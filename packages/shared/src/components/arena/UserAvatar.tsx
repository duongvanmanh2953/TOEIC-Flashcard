import React, { useState } from 'react';

export type UserAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface UserAvatarProps {
  src?: string | null;
  name?: string;
  gender?: 'male' | 'female' | null;
  ageGroup?: 'child' | 'teen' | 'adult' | null;
  size?: UserAvatarSize;
  className?: string;
  badge?: React.ReactNode;
  ringColor?: string;
}

const SIZE_MAP: Record<UserAvatarSize, { px: number; text: string; ring: string }> = {
  xs: { px: 24, text: 'text-[10px]', ring: 'ring-1' },
  sm: { px: 34, text: 'text-xs', ring: 'ring-1.5' },
  md: { px: 40, text: 'text-sm font-black', ring: 'ring-2' },
  lg: { px: 48, text: 'text-base font-black', ring: 'ring-2' },
  xl: { px: 88, text: 'text-2xl font-black', ring: 'ring-4' },
};

// Deterministic pleasing palette for initials fallback
const INITIALS_GRADIENTS = [
  'from-[#7967F2] to-[#6553D8]',
  'from-[#36D6A2] to-[#10B981]',
  'from-[#F4CF75] to-[#D59A73]',
  'from-[#38BDF8] to-[#0284C7]',
  'from-[#EC4899] to-[#BE185D]',
  'from-[#8B5CF6] to-[#6D28D9]',
];
const DEFAULT_AVATAR = '/assets/games/awards/player-male-adult-avatar.webp';

function getInitials(name: string): string {
  if (!name) return '?';
  const clean = name.trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

function getGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % INITIALS_GRADIENTS.length;
  return INITIALS_GRADIENTS[index];
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  src,
  name = 'Người chơi',
  gender,
  ageGroup,
  size = 'md',
  className = '',
  badge,
  ringColor,
}) => {
  const [failedSource, setFailedSource] = useState<string>();
  const sizeConfig = SIZE_MAP[size];
  const initials = getInitials(name);
  const gradient = getGradient(name);

  const fallbackSource = gender
    ? `/assets/games/awards/player-${gender}-${ageGroup || 'adult'}-avatar.webp`
    : undefined;
  const imageSource = fallbackSource && fallbackSource !== failedSource
    ? fallbackSource
    : src && src !== failedSource
      ? src
      : DEFAULT_AVATAR !== failedSource ? DEFAULT_AVATAR : undefined;
  const hasValidImage = Boolean(imageSource);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full select-none ${className}`}
      style={{
        width: `${sizeConfig.px}px`,
        height: `${sizeConfig.px}px`,
      }}
    >
      <div
        className={`w-full h-full rounded-full overflow-hidden flex items-center justify-center aspect-square flex-shrink-0 bg-[#19243B] ${
          ringColor ? `${sizeConfig.ring} ring-offset-2 ring-offset-[#090D19]` : ''
        }`}
        style={ringColor ? ({ '--tw-ring-color': ringColor } as React.CSSProperties) : undefined}
      >
        <div
          className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center text-white ${sizeConfig.text} font-bold tracking-tight shadow-inner`}
          aria-hidden={hasValidImage || undefined}
          role={hasValidImage ? undefined : 'img'}
          aria-label={hasValidImage ? undefined : name}
        >
          <span>{initials}</span>
        </div>
        {hasValidImage && (
          <img
            src={imageSource}
            alt={name}
            className="absolute inset-0 w-full h-full object-cover object-center block aspect-square rounded-full"
            loading="lazy"
            onError={() => setFailedSource(imageSource)}
          />
        )}
      </div>

      {badge && (
        <div className="absolute -bottom-1 -right-1 z-10 flex items-center justify-center">
          {badge}
        </div>
      )}
    </div>
  );
};
