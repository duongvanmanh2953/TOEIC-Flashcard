import React, { useState, useEffect, useCallback } from 'react';
import Lenis from 'lenis';
import AOS from 'aos';
import 'aos/dist/aos.css';

import { LiquidBackground } from './components/LiquidBackground';
import { LandingLoadingScreen } from './components/LandingLoadingScreen';
import { LandingHeader } from './components/LandingHeader';
import { LandingHero } from './components/LandingHero';
import { LandingLanguages } from './components/LandingLanguages';
import { LandingQuickActions } from './components/LandingQuickActions';
import { LandingLearningLoop } from './components/LandingLearningLoop';
import { LandingQuickNotesDemo } from './components/LandingQuickNotesDemo';
import { LandingPvPArena } from './components/LandingPvPArena';
import { LandingLiveDemo } from './components/LandingLiveDemo';
import { LandingAppDownload } from './components/LandingAppDownload';
import { LandingFeatures } from './components/LandingFeatures';
import { LandingReviews } from './components/LandingReviews';
import { LandingCTA } from './components/LandingCTA';
import { LandingFooter } from './components/LandingFooter';
import { HallOfFameGallery } from '@vocabflow/shared/src/components/arena/HallOfFameGallery';
import '@vocabflow/shared/src/components/arena/arena-identity.css';
import '@vocabflow/shared/src/components/arena/hall-of-fame-gallery.css';
import './components/LandingHallOfFame.css';
import './landing-redesign.css';
import './landing-redesign-v2.css';

const demoNames = ['Minh Anh', 'Gia Huy', 'Bảo Ngọc', 'Tuấn Kiệt', 'Linh Chi', 'Quốc Bảo', 'Khánh Vy', 'Hoàng Nam', 'Thảo My', 'Đức Anh'];
const demoLive = demoNames.map((displayName, index) => ({
  rank: index + 1, userId: `learner_${String(index + 1).padStart(2, '0')}`, displayName,
  avatar: `/assets/avatars/demo-${String((index % 8) + 1).padStart(2, '0')}.svg?v=20261209`,
  score: 14800 - index * 913, matches: 14 + index * 2, wins: 10 + index,
  accuracy: 98 - index * 2, correctCount: 286 - index * 17, speedPlacements: 8 - Math.floor(index / 2),
}));
const demoBattle = demoNames.map((displayName, index) => ({
  ...demoLive[(index + 3) % demoLive.length], rank: index + 1,
  userId: `arena_${String(index + 1).padStart(2, '0')}`, displayName,
  score: 9650 - index * 641, matches: 36 - index * 2, wins: 31 - index * 2,
}));

const hallOfFameApi = {
  get: async <T,>(url: string, signal: AbortSignal): Promise<T> => {
    if (signal.aborted) throw new DOMException('Request aborted', 'AbortError');
    const rows = url.includes('/battle') ? demoBattle : demoLive;
    return { page: 1, pageSize: 10, total: rows.length, podium: rows.slice(0, 3), items: rows } as T;
  },
  claim: async () => { throw new Error('Đăng nhập trong ứng dụng để nhận phần thưởng'); },
};

export const App: React.FC = () => {
  const [activeLoopStep, setActiveLoopStep] = useState(3);
  const [demoSelectedText] = useState('take immediate responsibility');
  const [demoSavedToNotes, setDemoSavedToNotes] = useState(false);

  // Initialize smooth scrolling and entrance animation once on mount
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let animationFrameId: number;
    function raf(time: number) {
      lenis.raf(time);
      animationFrameId = requestAnimationFrame(raf);
    }
    animationFrameId = requestAnimationFrame(raf);

    AOS.init({
      duration: 500,
      once: true,
      easing: 'ease-out-cubic',
      offset: 30,
    });

    return () => {
      cancelAnimationFrame(animationFrameId);
      lenis.destroy();
    };
  }, []);

  const handleSaveToNotes = useCallback(() => {
    setDemoSavedToNotes(true);
    setTimeout(() => setDemoSavedToNotes(false), 3000);
  }, []);

  return (
    <div className="landing-shell landing-redesign relative min-h-screen text-slate-100 flex flex-col overflow-x-hidden selection:bg-indigo-600 selection:text-white bg-[#060813] font-sans">
      {/* 0. Branded Loading Splash Screen */}
      <LandingLoadingScreen minDuration={700} />

      {/* 1. Static GPU-friendly Ambient Gradient Background */}
      <LiquidBackground />

      {/* 2. Main Foreground App Content */}
      <div className="relative z-10 flex flex-col min-h-screen">
        <LandingHeader />

        <main className="flex-1">
          {/* Hero Section */}
          <LandingHero />

          {/* Real product screens and the full feature catalog */}
          <LandingFeatures />

          <LandingLearningLoop
            activeLoopStep={activeLoopStep}
            onSelectStep={setActiveLoopStep}
          />

          <LandingQuickNotesDemo
            demoSelectedText={demoSelectedText}
            demoSavedToNotes={demoSavedToNotes}
            onSaveToNotes={handleSaveToNotes}
          />

          <LandingLiveDemo />

          {/* Language catalog and quick study routes */}
          <LandingLanguages />
          <LandingQuickActions />

          <LandingPvPArena />

          <section className="landing-hall-of-fame" aria-labelledby="landing-hall-title">
          <div className="landing-hall-heading"><span>VINH DANH ĐẤU SĨ</span><h2 id="landing-hall-title">Sảnh Vinh Danh</h2><p>Những người học đang dẫn đầu trên Đấu trường VocabFlow.</p><small>Dữ liệu minh họa · thứ hạng và ảnh đại diện đang dùng hồ sơ mẫu</small></div>
            <HallOfFameGallery api={hallOfFameApi} onSignIn={() => { window.location.href = 'https://app.vocalflow.site/login'; }} />
          </section>

          {/* Android App Direct Download & Mobile Showcase */}
          <LandingAppDownload />

          {/* Social Proof & Student Reviews */}
          <LandingReviews />

          {/* Final Call to Action */}
          <LandingCTA />
        </main>

        {/* Global Footer */}
        <LandingFooter />
      </div>
    </div>
  );
};

export default App;
