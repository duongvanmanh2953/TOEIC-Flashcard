import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Megaphone, X } from 'lucide-react';
import api from '../../lib/api';
import { useAuth } from '../../contexts/AuthContext';

type Campaign = {
  id: string;
  title: string;
  content: string;
  kind: string;
  placement: string;
  imageUrl?: string | null;
  actionLabel?: string | null;
  actionUrl?: string | null;
  createdAt: string;
  isDemo?: boolean;
};

export const DEMO_CAMPAIGNS: Campaign[] = [
  { id: 'welcome-broadcast', title: 'Chào mừng bạn đến với VocabFlow!', content: 'Một hành trình mới bắt đầu từ hôm nay. Khám phá lộ trình A2, luyện nghe mỗi ngày và biến từ vựng thành phản xạ tự nhiên.', kind: 'ANNOUNCEMENT', placement: 'BOTH', imageUrl: '/images/campaigns/welcome-broadcast.png', actionLabel: 'Khám phá lộ trình', actionUrl: '/journey', createdAt: new Date().toISOString(), isDemo: true },
  { id: 'a2-speaking-broadcast', title: 'A2: Nói tự nhiên trong tình huống đời thực', content: 'Luyện phản xạ qua những cuộc hội thoại ngắn, gần gũi và vừa sức.', kind: 'PROMOTION', placement: 'SLIDER', imageUrl: '/images/campaigns/a2-speaking.png', actionLabel: 'Luyện giao tiếp', actionUrl: '/ai-tutor', createdAt: new Date().toISOString(), isDemo: true },
  { id: 'listening-broadcast', title: 'Tin mới: Bật nghe nền, tích lũy từng ngày', content: 'Nghe tiếng Anh theo trình độ của bạn trong lúc nghỉ ngơi hoặc di chuyển.', kind: 'NEWS', placement: 'BOTH', imageUrl: '/images/campaigns/listening.png', actionLabel: 'Mở phòng nghe', actionUrl: '/listening', createdAt: new Date().toISOString(), isDemo: true },
];

const unwrap = (response: any): Campaign[] => {
  const payload = response?.data?.data ?? response?.data ?? response;
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
};

export const CampaignPromotions: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [popupId, setPopupId] = useState<string | null>(null);
  const hasDismissedPopup = useRef((() => {
    try { return window.localStorage.getItem(`vocabflow-news-hidden-${user?.id || 'guest'}`) === '1'; }
    catch { return false; }
  })());
  const hasShownPopupThisMount = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sliderTrackRef = useRef<HTMLDivElement>(null);
  const trackedImpressions = useRef(new Set<string>());

  useEffect(() => {
    let active = true;
    api.get('/notifications/campaigns/active')
      .then((response) => { if (active) { const live = unwrap(response); const available = live.length ? live : DEMO_CAMPAIGNS; const withNews = available.some((item) => item.kind === 'NEWS' && ['SLIDER', 'BOTH'].includes(item.placement)) ? available : [...available, DEMO_CAMPAIGNS.find((item) => item.kind === 'NEWS')!]; setCampaigns(withNews.sort((a, b) => b.createdAt.localeCompare(a.createdAt))); } })
      .catch(() => { if (active) setCampaigns(DEMO_CAMPAIGNS); })
      .finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [user?.id]);

  const popupCampaign = useMemo(() => {
    const latestNews = campaigns.filter((item) => item.kind === 'NEWS')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return latestNews ?? campaigns.find((item) => ['POPUP', 'BOTH'].includes(item.placement)) ?? campaigns[0];
  }, [campaigns]);

  useEffect(() => {
    let hiddenByUser = hasDismissedPopup.current;
    try {
      hiddenByUser ||= window.localStorage.getItem(`vocabflow-news-hidden-${user?.id || 'guest'}`) === '1';
    } catch { /* Storage can be unavailable in private browsing. */ }
    if (!loaded || !popupCampaign || popupId || hiddenByUser || hasShownPopupThisMount.current) return;
    const timer = window.setTimeout(() => {
      setPopupId(popupCampaign.id);
      hasShownPopupThisMount.current = true;
    }, 900);
    return () => window.clearTimeout(timer);
  }, [loaded, popupCampaign, popupId, user?.id]);

  const popup = campaigns.find((item) => item.id === popupId);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (popup && !dialog.open) dialog.showModal();
    if (!popup && dialog.open) dialog.close();
  }, [popup]);

  const track = (id: string, event: 'IMPRESSION' | 'CLICK' | 'DISMISS') => {
    if (campaigns.find((item) => item.id === id)?.isDemo) return;
    api.post(`/notifications/campaigns/${id}/event`, { event }).catch(() => undefined);
  };

  useEffect(() => { if (popup) track(popup.id, 'IMPRESSION'); }, [popup?.id]);

  useEffect(() => {
    campaigns.filter((item) => ['SLIDER', 'BOTH'].includes(item.placement)).forEach((item) => {
      if (trackedImpressions.current.has(item.id)) return;
      trackedImpressions.current.add(item.id);
      track(item.id, 'IMPRESSION');
    });
  }, [campaigns]);

  const dismissPopup = () => {
    if (popup) {
      track(popup.id, 'DISMISS');
      setCampaigns((items) => items.filter((item) => item.id !== popup.id));
    }
    setPopupId(null);
  };

  const hidePopupPermanently = () => {
    hasDismissedPopup.current = true;
    try { window.localStorage.setItem(`vocabflow-news-hidden-${user?.id || 'guest'}`, '1'); } catch { /* Storage can be unavailable in private browsing. */ }
    dismissPopup();
  };

  const openCampaign = (campaign: Campaign) => {
    track(campaign.id, 'CLICK');
    track(campaign.id, 'DISMISS');
    setCampaigns((items) => items.filter((item) => item.id !== campaign.id));
    if (!campaign.actionUrl) { navigate(`/news/${campaign.id}`); return; }
    if (campaign.actionUrl.startsWith('/')) navigate(campaign.actionUrl);
    else window.location.assign(campaign.actionUrl);
  };

  const sliders = campaigns.filter((item) => ['SLIDER', 'BOTH'].includes(item.placement));
  const moveSlider = (direction: -1 | 1) => {
    const track = sliderTrackRef.current;
    if (!track) return;
    const step = track.firstElementChild?.getBoundingClientRect().width ?? track.clientWidth;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const next = track.scrollLeft + direction * (step + 12);
    track.scrollTo({ left: next < 0 ? maxScroll : next > maxScroll ? 0 : next, behavior: 'smooth' });
  };
  return (
    <>
      {sliders.length > 0 && <section className="campaign-slider" aria-label="Thông tin và ưu đãi mới">
        <div className="campaign-slider-heading"><div><Megaphone size={17} aria-hidden="true" /><h2>Tin mới dành cho bạn</h2></div><div className="campaign-slider-controls"><button type="button" onClick={() => moveSlider(-1)} aria-label="Tin trước"><ArrowLeft size={16} /></button><button type="button" onClick={() => moveSlider(1)} aria-label="Tin tiếp theo"><ArrowRight size={16} /></button></div><Link className="campaign-all-news" to="/news">Tất cả tin <ArrowRight size={14} aria-hidden="true" /></Link></div>
        <div ref={sliderTrackRef} className="campaign-slider-track">
          {sliders.map((campaign) => <article key={campaign.id} className="campaign-slide">
            {campaign.imageUrl && <img src={campaign.imageUrl} alt="" loading="lazy" />}
            <div className="campaign-slide-copy"><span>{campaign.kind === 'PROMOTION' ? 'Ưu đãi' : campaign.kind === 'NEWS' ? 'Tin tức' : 'Cập nhật'}</span><h3>{campaign.title}</h3><p>{campaign.content}</p></div>
            <button type="button" onClick={() => openCampaign(campaign)}>{campaign.actionLabel || 'Xem chi tiết'} <ArrowRight size={15} aria-hidden="true" /></button>
          </article>)}
        </div>
      </section>}

      <dialog ref={dialogRef} className="campaign-dialog" aria-labelledby="campaign-dialog-title" onClick={(event) => { if (event.target === event.currentTarget) dismissPopup(); }} onCancel={(event) => { event.preventDefault(); dismissPopup(); }}>
        {popup && <div className="campaign-dialog-content">
          <button type="button" className="campaign-dialog-close" onClick={dismissPopup} aria-label="Đóng thông báo"><X size={18} /></button>
          {popup.imageUrl && <div className="campaign-dialog-art"><img className="campaign-dialog-image" src={popup.imageUrl} alt="" /><span className="campaign-live-badge"><span /> ĐANG PHÁT SÓNG</span><span className="campaign-art-orbit" aria-hidden="true">✦</span></div>}
          <span className="campaign-kind">{popup.kind === 'PROMOTION' ? 'Ưu đãi dành cho bạn' : popup.kind === 'NEWS' ? 'Tin mới' : 'LỜI CHÀO TỪ VOCABFLOW'}</span>
          <h2 id="campaign-dialog-title">{popup.title}</h2>
          <p>{popup.content}</p>
          <div className="campaign-dialog-actions">
            <button type="button" className="campaign-secondary-action" onClick={dismissPopup}>Để sau</button>
            <button type="button" className="campaign-secondary-action" onClick={hidePopupPermanently}>Không hiển thị lại</button>
            <button type="button" className="campaign-primary-action" onClick={() => openCampaign(popup)}>{popup.actionLabel || 'Xem chi tiết'} <ArrowRight size={16} /></button>
          </div>
        </div>}
      </dialog>
    </>
  );
};
