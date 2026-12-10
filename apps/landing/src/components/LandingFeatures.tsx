import React, { useState } from 'react';
import { ArrowRight, Mic, MessageCircle } from 'lucide-react';
import { SpotlightCard } from './ReactBitsSpotlightCard';
import { DeviceMockup } from './DeviceMockup';
import { HandwritingDemo } from './HandwritingDemo';

type FeatureTab = 'coach' | 'interview' | 'dashboard';

const FEATURE_TOUR: Record<FeatureTab, { label: string; title: string; copy: string; image: string; alt: string; href: string; action: string }> = {
  coach: {
    label: 'Gia sư AI',
    title: 'Hỏi, luyện và nhận gợi ý ngay trong cuộc trò chuyện.',
    copy: 'Trò chuyện bằng giọng nói hoặc văn bản, luyện phát âm và biến phần đang học thành quiz.',
    image: '/assets/app-screens/ai-coach.png?v=20261209',
    alt: 'Màn hình gia sư AI VocabFlow với cuộc trò chuyện luyện tiếng Anh',
    href: 'https://app.vocalflow.site/ai-tutor',
    action: 'Mở Gia sư AI',
  },
  interview: {
    label: 'Phỏng vấn AI',
    title: 'Tập trả lời phỏng vấn theo vị trí bạn muốn ứng tuyển.',
    copy: 'Chọn tình huống, thực hành hội thoại và xem phản hồi để cải thiện câu trả lời tiếp theo.',
    image: '/assets/app-screens/interview-studio.png?v=20261209',
    alt: 'Màn hình AI Interview Studio trong ứng dụng VocabFlow',
    href: 'https://app.vocalflow.site/interview',
    action: 'Mở Interview Studio',
  },
  dashboard: {
    label: 'Lộ trình học',
    title: 'Biết hôm nay nên học gì và bước kế tiếp là gì.',
    copy: 'Xem phiên ôn, tiến độ mục tiêu, lộ trình cá nhân và các công cụ học trong cùng một dashboard.',
    image: '/assets/app-screens/learning-dashboard.png?v=20261209',
    alt: 'Dashboard VocabFlow với tiến độ, lộ trình và các công cụ học tập',
    href: 'https://app.vocalflow.site/dashboard',
    action: 'Mở dashboard',
  },
};

const FEATURE_GROUPS = [
  {
    id: 'memory',
    title: 'Học & ghi nhớ',
    eyebrow: 'HỆ THỐNG HỌC CÁ NHÂN',
    summary: 'Tạo kho từ, ôn đúng thời điểm và biến từ mới thành trí nhớ dài hạn.',
    image: '/assets/app-screens/learning-dashboard.png?v=20261209',
    imageAlt: 'Dashboard lộ trình và phiên ôn tập của VocabFlow',
    items: [
      ['Ôn tập FSRS', 'Ôn đúng từ sắp quên theo lịch cá nhân.', '/review'],
      ['Kho từ cá nhân', 'Tạo deck riêng và lưu từ cần học.', '/word-bank'],
      ['Từ điển & từ vựng', 'Tra nghĩa, ví dụ và phát âm theo ngữ cảnh.', '/vocabulary'],
      ['Không gian đa ngữ', 'Học tiếng Anh, Nhật, Trung, Hàn và hơn thế.', '/languages'],
      ['Cứu từ hay quên', 'Tập trung ôn lại những từ thường sai.', '/forgotten-words'],
      ['Ghi chú nhanh', 'Lưu từ và câu ngay khi đang đọc.', '/notes'],
      ['Học ngoại tuyến', 'Tiếp tục với dữ liệu đã lưu trên thiết bị.', '/dashboard'],
    ],
  },
  {
    id: 'practice',
    title: 'Luyện nói, viết & làm bài',
    eyebrow: 'THỰC HÀNH CHỦ ĐỘNG',
    summary: 'Luyện giao tiếp, chữ viết và các dạng bài thi trong một luồng học.',
    image: '/assets/app-screens/interview-studio.png?v=20261209',
    imageAlt: 'Giao diện luyện phỏng vấn AI trong ứng dụng VocabFlow',
    items: [
      ['Luyện viết từ vựng', 'Tự viết từ gợi ý để nhớ mặt chữ và cách viết.', '/review?mode=handwriting'],
      ['AI Interview Studio', 'Thực hành phỏng vấn theo vị trí và tình huống.', '/interview'],
      ['Listening Lab', 'Luyện nghe theo bài tập và chủ đề.', '/listening'],
      ['Ngữ pháp chuyên sâu', 'Ôn cấu trúc câu bằng bài tập tương tác.', '/grammar'],
      ['Ngân hàng đề TOEIC', 'Làm đề theo phiên và xem lại câu sai.', '/exams'],
      ['Tạo quiz riêng', 'Chọn nội dung và tạo bài luyện theo mục tiêu.', '/custom-quiz'],
      ['Kiểm tra trình độ', 'Tìm điểm bắt đầu phù hợp với bạn.', '/placement-test'],
    ],
  },
  {
    id: 'progress',
    title: 'Tiến độ & cộng đồng',
    eyebrow: 'CÙNG NHAU TIẾN BỘ',
    summary: 'Theo dõi mục tiêu, thi đấu, chia sẻ bộ từ và học cùng cộng đồng.',
    image: '/assets/games/arena-discovery.webp?v=20261209',
    imageAlt: 'Sân khấu đấu trường VocabFlow và khu vực vinh danh',
    items: [
      ['Phân tích học tập', 'Theo dõi độ nhớ, thói quen và điểm cần bù.', '/progress'],
      ['Lộ trình học', 'Xem các chặng tiến tới mục tiêu.', '/journey'],
      ['Đấu trường thời gian thực', 'Đấu phản xạ từ vựng với người học khác.', '/games'],
      ['Bảng Vàng', 'Xem thứ hạng và thành tích cộng đồng.', '/leaderboard'],
      ['Bảng tin học tập', 'Đọc và chia sẻ kinh nghiệm học.', '/community-knowledge'],
      ['Chia sẻ bộ từ', 'Khám phá deck do cộng đồng tạo.', '/community'],
      ['VocabFlow Kids', 'Trò chơi và hoạt động học dành cho trẻ.', 'https://kid.vocalflow.site'],
    ],
  },
];

export const LandingFeatures: React.FC = React.memo(() => {
  const [activeTab, setActiveTab] = useState<FeatureTab>('coach');
  const [openGroup, setOpenGroup] = useState<string | null>('memory');
  const activeFeature = FEATURE_TOUR[activeTab];

  return (
    <section id="smart-features" className="landing-feature-showcase" aria-labelledby="feature-showcase-title">
      <header className="feature-showcase-heading">
        <p className="feature-overline">VocabFlow AI</p>
        <h2 id="feature-showcase-title">Một ứng dụng. Nhiều cách để tiến bộ.</h2>
        <p>Nhìn trực tiếp vào các màn hình đang có trong ứng dụng.</p>
      </header>

      <div className="feature-tour" aria-label="Xem nhanh các màn hình trong ứng dụng">
        <div className="feature-tour-tabs" role="group" aria-label="Chọn màn hình ứng dụng">
          {(Object.keys(FEATURE_TOUR) as FeatureTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              id={`tour-tab-${tab}`}
              aria-pressed={activeTab === tab}
              aria-controls="feature-tour-panel"
              className={activeTab === tab ? 'active' : ''}
              onClick={() => setActiveTab(tab)}
            >
              {tab === 'coach' ? <MessageCircle size={17} aria-hidden="true" /> : tab === 'interview' ? <Mic size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
              {FEATURE_TOUR[tab].label}
            </button>
          ))}
        </div>

        <div className="feature-tour-panel" id="feature-tour-panel" aria-live="polite" aria-labelledby={`tour-tab-${activeTab}`}>
          <div className="feature-tour-copy">
            <h3>{activeFeature.title}</h3>
            <p>{activeFeature.copy}</p>
            <a href={activeFeature.href} className="feature-tour-link">{activeFeature.action} <ArrowRight size={16} /></a>
          </div>
          <SpotlightCard className="feature-tour-shot" spotlightColor="rgba(195, 243, 107, 0.12)">
            <DeviceMockup key={activeFeature.image} image={activeFeature.image} alt={activeFeature.alt} label={activeFeature.label.toUpperCase()} />
          </SpotlightCard>
        </div>
      </div>

      <HandwritingDemo />

      <div className="feature-catalog" aria-label="Các công cụ học tập khác">
        {FEATURE_GROUPS.map((group) => {
          const isOpen = openGroup === group.id;
          return (
            <section className={`feature-catalog-group${isOpen ? ' is-open' : ''}`} key={group.id}>
              <button
                type="button"
                className="feature-group-toggle"
                aria-expanded={isOpen}
                aria-controls={`feature-group-${group.id}`}
                onClick={() => setOpenGroup(isOpen ? null : group.id)}
              >
                <img src={group.image} alt={group.imageAlt} loading="lazy" />
                <span className="feature-group-image-shade" aria-hidden="true" />
                <span className="feature-group-count">{String(group.items.length).padStart(2, '0')} CÔNG CỤ</span>
                <span className="feature-group-title"><small>{group.eyebrow}</small><strong>{group.title}</strong><em>{group.summary}</em></span>
                <span className="feature-group-chevron" aria-hidden="true">{isOpen ? '−' : '+'}</span>
              </button>
              {isOpen && (
                <ul className="feature-group-items" id={`feature-group-${group.id}`}>
                  {group.items.map(([title, description, href], index) => (
                    <li key={title}>
                      <a href={href.startsWith('https://') ? href : `https://app.vocalflow.site${href}`} target={href.startsWith('https://kid.') ? '_blank' : undefined} rel={href.startsWith('https://kid.') ? 'noreferrer' : undefined}>
                        <span className="feature-item-number">{String(index + 1).padStart(2, '0')}</span>
                        <span className="feature-item-copy"><strong>{title}</strong><small>{description}</small></span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
});

LandingFeatures.displayName = 'LandingFeatures';
