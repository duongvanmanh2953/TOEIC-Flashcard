import React, { useId } from 'react';

export type TrophyTier = 'gold' | 'silver' | 'bronze';

export interface ChampionshipCupProps {
  tier: TrophyTier;
  size?: number;
  className?: string;
  showGlow?: boolean;
  showWreath?: boolean;
}

export const ChampionshipCup: React.FC<ChampionshipCupProps> = ({
  tier,
  size = 36,
  className = '',
  showGlow = true,
  showWreath = false,
}) => {
  const isGold = tier === 'gold';
  const isSilver = tier === 'silver';
  const rankNum = isGold ? '1' : isSilver ? '2' : '3';

  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const gradientId = `${tier}CupGrad_${safeId}`;
  const rimGradId = `${tier}RimGrad_${safeId}`;

  const config = {
    gold: {
      gradientId,
      rimGradId,
      stop1: '#FFFDE7',
      stop2: '#FEF08A',
      stop3: '#FBBF24',
      stop4: '#EAB308',
      stop5: '#B45309',
      stop6: '#78350F',
      rim: '#FEF08A',
      star: '#FFFBEB',
      stroke: '#FDE047',
      base: '#1E1B18',
      baseTrim: '#EAB308',
      glow: 'rgba(250, 204, 21, 0.65)',
      wreathColor: '#D97706',
    },
    silver: {
      gradientId,
      rimGradId,
      stop1: '#FFFFFF',
      stop2: '#F8FAFC',
      stop3: '#E2E8F0',
      stop4: '#CBD5E1',
      stop5: '#94A3B8',
      stop6: '#475569',
      rim: '#FFFFFF',
      star: '#FFFFFF',
      stroke: '#E2E8F0',
      base: '#0F172A',
      baseTrim: '#CBD5E1',
      glow: 'rgba(226, 232, 240, 0.55)',
      wreathColor: '#94A3B8',
    },
    bronze: {
      gradientId,
      rimGradId,
      stop1: '#FFF7ED',
      stop2: '#FFEDD5',
      stop3: '#FDBA74',
      stop4: '#EA580C',
      stop5: '#C2410C',
      stop6: '#7C2D12',
      rim: '#FED7AA',
      star: '#FFF7ED',
      stroke: '#FB923C',
      base: '#1C130D',
      baseTrim: '#EA580C',
      glow: 'rgba(234, 88, 12, 0.55)',
      wreathColor: '#C2410C',
    },
  }[tier];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${showGlow ? `filter drop-shadow-[0_4px_12px_${config.glow}]` : ''} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={config.gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={config.stop1} />
          <stop offset="20%" stopColor={config.stop2} />
          <stop offset="50%" stopColor={config.stop3} />
          <stop offset="80%" stopColor={config.stop4} />
          <stop offset="100%" stopColor={config.stop5} />
        </linearGradient>
        <linearGradient id={config.rimGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={config.stop4} />
          <stop offset="50%" stopColor={config.stop1} />
          <stop offset="100%" stopColor={config.stop5} />
        </linearGradient>
      </defs>

      {/* Optional Laurel Wreath Leaves */}
      {showWreath && (
        <g stroke={config.wreathColor} strokeWidth="1.2" strokeLinecap="round" opacity="0.85">
          <path d="M 18,52 C 10,40 11,24 20,14" fill="none" />
          <ellipse cx="14" cy="42" rx="2" ry="4" transform="rotate(-30 14 42)" fill={config.wreathColor} />
          <ellipse cx="12" cy="30" rx="2" ry="4" transform="rotate(-15 12 30)" fill={config.wreathColor} />
          <ellipse cx="15" cy="20" rx="2" ry="4" transform="rotate(15 15 20)" fill={config.wreathColor} />

          <path d="M 54,52 C 62,40 61,24 52,14" fill="none" />
          <ellipse cx="58" cy="42" rx="2" ry="4" transform="rotate(30 58 42)" fill={config.wreathColor} />
          <ellipse cx="60" cy="30" rx="2" ry="4" transform="rotate(15 60 30)" fill={config.wreathColor} />
          <ellipse cx="57" cy="20" rx="2" ry="4" transform="rotate(-15 57 20)" fill={config.wreathColor} />
        </g>
      )}

      {/* Handles Left & Right */}
      <path
        d="M23 20 C13 20 11 36 22 39 C22.6 39 23 37.5 22.5 36 C15 34 16 23.5 24 23.5 Z"
        fill={`url(#${config.gradientId})`}
        stroke={config.stroke}
        strokeWidth="0.8"
      />
      <path
        d="M49 20 C59 20 61 36 50 39 C49.4 39 49 37.5 49.5 36 C57 34 56 23.5 48 23.5 Z"
        fill={`url(#${config.gradientId})`}
        stroke={config.stroke}
        strokeWidth="0.8"
      />

      {/* Main Cup Body */}
      <path
        d="M21 16 H51 C51 16 52 34 36 43 C20 34 21 16 21 16 Z"
        fill={`url(#${config.gradientId})`}
        stroke={config.stroke}
        strokeWidth="1.2"
      />

      {/* Cup Specular Highlights */}
      <path
        d="M24 18 C24 18 25 32 36 39 C27 34 26 22 26 18 Z"
        fill="#FFFFFF"
        opacity="0.25"
      />

      {/* Cup Top Rim */}
      <ellipse cx="36" cy="16" rx="15" ry="4" fill={`url(#${config.rimGradId})`} stroke={config.stroke} strokeWidth="0.8" />
      <ellipse cx="36" cy="16" rx="12" ry="2.2" fill={config.stop6} opacity="0.65" />

      {/* Cup Stem */}
      <path d="M33 42 H39 L38 52 H34 Z" fill={`url(#${config.gradientId})`} stroke={config.stroke} strokeWidth="0.8" />
      <ellipse cx="36" cy="52" rx="9" ry="2.5" fill={`url(#${config.rimGradId})`} stroke={config.stroke} strokeWidth="0.8" />

      {/* Pedestal Base */}
      <path d="M28 53 L44 53 L47 61 L25 61 Z" fill={`url(#${config.gradientId})`} stroke={config.stroke} strokeWidth="0.8" />
      <rect x="22" y="61" width="28" height="4.5" rx="2" fill={config.base} stroke={config.baseTrim} strokeWidth="1" />

      {/* Central Star or Number Medallion */}
      <circle cx="36" cy="27" r="6" fill="#0A0F1D" opacity="0.6" stroke={config.stroke} strokeWidth="0.8" />
      <text
        x="36"
        y="30.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="900"
        fill={config.star}
        fontFamily="sans-serif"
      >
        {rankNum}
      </text>
    </svg>
  );
};

export interface LuxuryCrownProps {
  size?: number;
  tier?: 'gold' | 'silver' | 'bronze';
  className?: string;
}

export const LuxuryCrown: React.FC<LuxuryCrownProps> = ({
  size = 24,
  tier = 'gold',
  className = '',
}) => {
  const isGold = tier === 'gold';
  const isSilver = tier === 'silver';
  const color = isGold ? '#F59E0B' : isSilver ? '#CBD5E1' : '#EA580C';
  const stroke = isGold ? '#FEF08A' : isSilver ? '#FFFFFF' : '#FED7AA';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 filter drop-shadow-[0_2px_8px_${color}] ${className}`}
      aria-hidden="true"
    >
      <path
        d="M3 18L4.5 9L9 13.5L12 6L15 13.5L19.5 9L21 18H3Z"
        fill={color}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="4.5" cy="8" r="1.5" fill={stroke} />
      <circle cx="12" cy="5" r="1.5" fill={stroke} />
      <circle cx="19.5" cy="8" r="1.5" fill={stroke} />
      <path d="M4 18H20V20H4V18Z" fill="#1E1B18" stroke={stroke} strokeWidth="1" />
    </svg>
  );
};
