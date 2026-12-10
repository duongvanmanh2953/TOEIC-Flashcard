import React from 'react';

export interface ArenaCountdownRingProps {
  seconds: number;
  duration?: number;
  closed?: boolean;
  compact?: boolean;
  label?: string;
  className?: string;
}

export function getTimerColor(seconds: number, duration: number = 20, closed: boolean = false) {
  if (closed) {
    return {
      stroke: '#10B981', // Mint Correct
      textColor: 'text-emerald-600 dark:text-emerald-400',
      bgColor: 'bg-white dark:bg-slate-900 border-emerald-500/40',
      glow: 'rgba(16, 185, 129, 0.35)',
    };
  }

  const percent = Math.max(0, Math.min(100, (seconds / Math.max(1, duration)) * 100));

  if (seconds <= 5 || percent <= 25) {
    return {
      stroke: '#EF4444', // Vivid Danger Red
      textColor: 'text-rose-600 dark:text-rose-400',
      bgColor: 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 shadow-sm',
      glow: 'rgba(239, 68, 68, 0.7)',
    };
  }

  if (percent <= 50) {
    return {
      stroke: '#F59E0B', // Amber
      textColor: 'text-amber-600 dark:text-amber-400',
      bgColor: 'bg-white dark:bg-slate-900 border-amber-500/50',
      glow: 'rgba(245, 158, 11, 0.35)',
    };
  }

  if (percent <= 75) {
    return {
      stroke: '#F59E0B', // Gold/Warning
      textColor: 'text-amber-600 dark:text-amber-400',
      bgColor: 'bg-white dark:bg-slate-900 border-amber-500/40',
      glow: 'rgba(245, 158, 11, 0.35)',
    };
  }

  return {
    stroke: '#6366F1', // Indigo Brand
    textColor: 'text-indigo-600 dark:text-indigo-400',
    bgColor: 'bg-white dark:bg-slate-900 border-indigo-500/40',
    glow: 'rgba(99, 102, 241, 0.35)',
  };
}

/**
 * Signature Championship Countdown Ring:
 * - A single, refined circular timer box with clean typography
 * - Large tabular numerals in center (no horizontal jumping)
 * - Clean SEC label below
 * - Single circular SVG progress ring enclosing the box, reducing smoothly
 * - Light & Dark mode adaptive design tokens
 */
export const ArenaCountdownRing: React.FC<ArenaCountdownRingProps> = ({
  seconds,
  duration = 20,
  closed = false,
  compact = false,
  label = 'thời gian còn lại',
  className = '',
}) => {
  const clampedSec = Math.max(0, seconds);
  const formattedSec = clampedSec < 10 ? `0${clampedSec}` : `${clampedSec}`;
  const isUrgent = clampedSec <= 5 && !closed;

  const color = getTimerColor(clampedSec, duration, closed);

  // SVG Geometry
  const size = compact ? 46 : 64;
  const strokeWidth = compact ? 3 : 4;
  const center = size / 2;
  const radius = center - strokeWidth - 1;
  const circumference = 2 * Math.PI * radius;

  const fraction = closed ? 0 : Math.max(0, Math.min(1, clampedSec / Math.max(1, duration)));
  const strokeDashoffset = circumference * (1 - fraction);

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      aria-label={`${label}: ${clampedSec}s`}
      title={`${label}: ${clampedSec}s`}
    >
      {/* Circular timer face */}
      <div
        className={`relative flex items-center justify-center rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs transition-colors duration-300 ${
          compact ? 'w-[46px] h-[46px]' : 'w-[64px] h-[64px]'
        } ${isUrgent ? 'ring-2 ring-rose-500/30' : ''}`}
      >
        {/* SVG Progress Ring surrounding the box */}
        <svg
          width={size}
          height={size}
          className="absolute inset-0 pointer-events-none transform -rotate-90"
        >
          {/* Background Track Circle */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-slate-100 dark:text-slate-800"
            strokeWidth={strokeWidth}
          />
          {/* Animated Progress Ring */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={color.stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        {/* Center Numbers */}
        <div className="relative z-10 flex flex-col items-center justify-center leading-none">
          <div className="flex items-center justify-center">
            <span
              className={`font-mono font-black tabular-nums transition-all duration-150 ${
                compact ? 'text-base' : 'text-xl sm:text-2xl'
              } ${color.textColor} ${
                isUrgent ? 'text-rose-600 dark:text-rose-400 animate-pulse' : ''
              }`}
            >
              {formattedSec}
            </span>
          </div>
          {!compact && (
            <span className={`text-[8px] sm:text-[9px] font-bold uppercase tracking-wider mt-0.5 ${
              isUrgent ? 'text-rose-600 dark:text-rose-400 font-black' : 'text-slate-400 dark:text-slate-500'
            }`}>
              {closed ? 'HẾT' : 'SEC'}
            </span>
          )}
        </div>
      </div>

      {/* Visually hidden for screen readers & test assertions */}
      <span className="sr-only">
        {label}: {clampedSec}s
      </span>
    </div>
  );
};
