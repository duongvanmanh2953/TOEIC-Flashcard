import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Newspaper } from 'lucide-react';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_CAMPAIGNS } from '../components/campaigns/CampaignPromotions';

type NewsItem = {
  id: string; title: string; content: string; kind: string; imageUrl?: string | null;
  actionUrl?: string | null; actionLabel?: string | null; createdAt: string; isDemo?: boolean;
};

export const NewsPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const trackedImpressions = useRef(new Set<string>());
  useEffect(() => {
    let active = true;
    api.get('/notifications/campaigns/news')
      .then((response: any) => {
        const payload = response?.data?.data ?? response?.data ?? response;
        const list = Array.isArray(payload) ? payload : payload?.items || [];
        if (active) setItems(list.length ? list : DEMO_CAMPAIGNS);
      })
      .catch(() => { if (active) setItems(DEMO_CAMPAIGNS); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    items.forEach((item) => {
      if (trackedImpressions.current.has(item.id)) return;
      trackedImpressions.current.add(item.id);
      if (!item.isDemo) api.post(`/notifications/campaigns/${item.id}/event`, { event: 'IMPRESSION' }).catch(() => undefined);
    });
  }, [items]);

  const selected = items.find((item) => item.id === id);
  const openAction = (item: NewsItem) => {
    if (!item.isDemo) api.post(`/notifications/campaigns/${item.id}/event`, { event: 'CLICK' }).catch(() => undefined);
    if (!item.actionUrl) return;
    if (item.actionUrl.startsWith('/')) navigate(item.actionUrl);
    else window.location.assign(item.actionUrl);
  };

  return <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
    <Link to="/dashboard" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline dark:text-emerald-300"><ArrowLeft size={16} /> Về trang học</Link>
    <header className="flex items-start gap-3 border-b border-slate-200 pb-5 dark:border-slate-800">
      <span className="rounded-xl bg-emerald-100 p-2.5 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"><Newspaper size={21} /></span>
      <div><h1 className="text-2xl font-bold text-slate-950 dark:text-white">Tin tức và ưu đãi</h1><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Cập nhật tính năng học tập, lịch sự kiện và chương trình dành cho bạn.</p></div>
    </header>
    {loading ? <p role="status" className="py-10 text-center text-slate-500">Đang tải tin…</p>
      : selected ? <article className="mx-auto max-w-3xl space-y-5">
        {selected.imageUrl && <img src={selected.imageUrl} alt="" className="max-h-[380px] w-full rounded-2xl object-cover" />}
        <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{selected.kind === 'PROMOTION' ? 'Ưu đãi' : selected.kind === 'NEWS' ? 'Tin tức' : 'Cập nhật'}</div>
        <h2 className="text-3xl font-bold leading-tight text-slate-950 dark:text-white">{selected.title}</h2>
        <time dateTime={selected.createdAt} className="text-sm text-slate-500">{new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long' }).format(new Date(selected.createdAt))}</time>
        <p className="whitespace-pre-wrap text-base leading-7 text-slate-700 dark:text-slate-200">{selected.content}</p>
        {selected.actionUrl && <button type="button" onClick={() => openAction(selected)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900">{selected.actionLabel || 'Xem chi tiết'} <ArrowRight size={16} /></button>}
      </article> : items.length ? <div className="grid gap-4 sm:grid-cols-2">
        {items.map((item) => <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" className="h-44 w-full object-cover" />}
          <div className="space-y-3 p-4"><div className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">{item.kind === 'PROMOTION' ? 'Ưu đãi' : item.kind === 'NEWS' ? 'Tin tức' : 'Cập nhật'}</div><h2 className="text-lg font-bold text-slate-950 dark:text-white">{item.title}</h2><p className="line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">{item.content}</p><Link to={`/news/${item.id}`} className="inline-flex min-h-10 items-center gap-2 font-semibold text-emerald-800 hover:underline dark:text-emerald-300">Đọc tin <ArrowRight size={15} /></Link></div>
        </article>)}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 px-5 py-14 text-center dark:border-slate-700"><h2 className="font-semibold text-slate-800 dark:text-slate-100">Chưa có tin mới</h2><p className="mt-1 text-sm text-slate-500">Thông tin và sự kiện mới sẽ xuất hiện ở đây.</p></div>}
  </main>;
};
