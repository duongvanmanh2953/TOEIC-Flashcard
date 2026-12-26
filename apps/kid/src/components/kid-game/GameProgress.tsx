// ============================================================================
// GAME PROGRESS — UNIFIED SYSTEM COMPONENT
// GPU-accelerated animated progress bar • Pill indicator • High visibility
// ============================================================================

import React, { memo } from 'react';

interface GameProgressProps {
  current: number;
  total: number;
  className?: string;
  showText?: boolean;
}

export const GameProgress: React.FC<GameProgressProps> = memo(({
  current,
  total,
  className = '',
  showText = true,
}) => {
  const percentage = Math.min(100, Math.max(0, (current / Math.max(1, total)) * 100));

  return (
    <div className={`flex items-center gap-1.5 ${className}`} role="progressbar" aria-label="Tiến độ trò chơi" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.min(current, total)}>
      {/* Track */}
      <div className="relative w-12 sm:w-36 md:w-48 h-3.5 rounded-full bg-slate-900/10 p-0.5 overflow-hidden border border-slate-300/60">
        {/* Fill bar */}
        <div
          className="h-full rounded-full bg-emerald-500 transition-[width] duration-300 ease-out motion-reduce:transition-none"
          style={{
            width: `${percentage}%`,
            willChange: 'width',
          }}
        />
      </div>

      {/* Label count */}
      {showText && (
        <span className="text-[10px] sm:text-xs font-black tracking-tight text-slate-800 select-none whitespace-nowrap">
          {current}/{total}
        </span>
      )}
    </div>
  );
});
