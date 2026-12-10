import React from 'react';
import { ArrowDownRight, ArrowRight, Flame } from 'lucide-react';
import { SpotlightCard } from './ReactBitsSpotlightCard';
import { DeviceMockup } from './DeviceMockup';

export const LandingHero: React.FC = React.memo(() => (
  <section className="landing-hero section-wrap" aria-labelledby="landing-title">
    <div className="hero-copy">
      <h1 id="landing-title">Nhớ từ lâu hơn.<br />Nói tự tin hơn.</h1>
      <p className="hero-lead">
        Ôn tập thông minh, luyện viết từ vựng và thực hành cùng gia sư AI — trong một workspace cho TOEIC, IELTS và hơn 7 ngôn ngữ.
      </p>
      <div className="hero-actions">
        <a href="https://app.vocalflow.site/dashboard" className="hero-primary">Bắt đầu học miễn phí <ArrowRight size={17} /></a>
        <a href="#smart-features" className="hero-secondary">Xem tính năng <ArrowDownRight size={16} /></a>
      </div>
      <div className="hero-proof" aria-label="Công cụ học tập">
        <span><strong>TOEIC · IELTS · JLPT · HSK</strong><small>7+ ngôn ngữ · lộ trình cá nhân</small></span>
        <span className="proof-divider" aria-hidden="true" />
        <span className="proof-streak"><Flame size={17} /> Ôn tập FSRS</span>
      </div>
    </div>

    <div className="device-stage">
      <SpotlightCard className="hero-product-shot" spotlightColor="rgba(195, 243, 107, 0.14)">
        <DeviceMockup
          image="/assets/app-screens/ai-coach.png?v=20261209"
          mobileImage="/assets/app-preview-mobile.png?v=20261209"
          alt="Ảnh chụp giao diện VocabFlow trong ứng dụng trên thiết bị"
          label="VOCABFLOW AI · STUDY WORKSPACE"
        />
      </SpotlightCard>
      <p className="device-caption">Giao diện thật trong ứng dụng · hiển thị trên mockup thiết bị</p>
    </div>
  </section>
));

LandingHero.displayName = 'LandingHero';
