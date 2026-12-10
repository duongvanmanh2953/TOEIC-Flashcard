import React from 'react';

/**
 * Quiet overlays keep the question and answer panels readable over the shared
 * blurred arena artwork rendered by the game room shell.
 */
export const LiveArenaBackground: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`qa-arena-backdrop qa-arena-backdrop--live ${className}`} aria-hidden="true" />
);

export const BattleArenaBackground: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`qa-arena-backdrop qa-arena-backdrop--battle ${className}`} aria-hidden="true" />
);

/**
 * 2.3 Championship Background (The Champions Night)
 * - Application background in the active theme
 * - Warm golden spotlights angling down from above onto the Podium
 * - Warm reflective stage floor light
 * - Soft glowing halo behind the golden trophy
 * - Floating golden shimmer particles and slow-moving light trails
 * - High contrast: Champion gold & Silver highlight remain dazzling on dark
 */
export const ChampionshipBackground: React.FC<{ className?: string }> = ({ className = '' }) => {
  const gradient = React.useId();
  return (
    <div
      className={`absolute inset-0 pointer-events-none overflow-hidden select-none z-0 ${className}`}
      aria-hidden="true"
    >
      {/* Application theme background */}
      <div className="absolute inset-0 bg-[var(--color-background)]" />

      {/* Dual angled golden spotlights down onto the podium */}
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[550px] opacity-30 blur-[90px]"
        style={{
          background: 'radial-gradient(ellipse at 50% 0%, #FFE2A0 0%, #F4CF75 35%, rgba(244,207,117,0.1) 65%, transparent 80%)',
        }}
      />

      {/* Warm reflective stage floor glow */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[1100px] h-[340px] opacity-25 blur-[110px]"
        style={{
          background: 'radial-gradient(ellipse at 50% 100%, #F4CF75 0%, #7967F2 40%, transparent 75%)',
        }}
      />

      {/* Floating golden dust particles */}
      <div className="absolute inset-0 overflow-hidden">
        {[
          { top: '15%', left: '20%', size: 3, delay: '0s', dur: '4s' },
          { top: '25%', left: '78%', size: 4, delay: '1s', dur: '5s' },
          { top: '35%', left: '48%', size: 5, delay: '0.5s', dur: '4.5s' },
          { top: '50%', left: '15%', size: 3, delay: '2s', dur: '6s' },
          { top: '60%', left: '85%', size: 4, delay: '1.5s', dur: '5.5s' },
          { top: '40%', left: '30%', size: 3, delay: '2.5s', dur: '4s' },
          { top: '45%', left: '70%', size: 3, delay: '3s', dur: '5s' },
          { top: '20%', left: '55%', size: 4, delay: '0.8s', dur: '6s' },
        ].map((p, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#FFE2A0] shadow-[0_0_8px_#FFE2A0] animate-pulse"
            style={{
              top: p.top,
              left: p.left,
              width: `${p.size}px`,
              height: `${p.size}px`,
              animationDelay: p.delay,
              animationDuration: p.dur,
              opacity: 0.65,
            }}
          />
        ))}
      </div>

      {/* Vector spotlight cones & stage beams */}
      <svg
        className="absolute inset-0 w-full h-full opacity-20"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`${gradient}-left`} x1="20%" y1="0%" x2="50%" y2="80%">
            <stop offset="0%" stopColor="#FFE2A0" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#F4CF75" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F4CF75" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={`${gradient}-right`} x1="80%" y1="0%" x2="50%" y2="80%">
            <stop offset="0%" stopColor="#FFE2A0" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#F4CF75" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F4CF75" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Left and Right crossing spotlights targeting center podium */}
        <polygon points="150,0 250,0 580,820 420,820" fill={`url(#${gradient}-left)`} />
        <polygon points="850,0 750,0 420,820 580,820" fill={`url(#${gradient}-right)`} />

        {/* Subtle stage perimeter glow ring */}
        <ellipse cx="50%" cy="85%" rx="38%" ry="12%" fill="none" stroke="#F4CF75" strokeWidth="1" strokeOpacity="0.25" strokeDasharray="6 8" />
      </svg>
    </div>
  );
};
