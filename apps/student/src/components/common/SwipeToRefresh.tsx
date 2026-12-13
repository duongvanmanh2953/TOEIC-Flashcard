import React, { useRef, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import { Check, RefreshCw } from 'lucide-react';

type SwipeToRefreshProps = {
  children: React.ReactNode;
  onRefresh: () => void | Promise<void>;
  threshold?: number;
  maxPull?: number;
  className?: string;
};

type PullState = 'idle' | 'pulling' | 'refreshing' | 'success';

const SUCCESS_DURATION_MS = 650;

function canScrollUpFrom(target: EventTarget | null): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = window.getComputedStyle(node).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && node.scrollTop > 0) return true;
    node = node.parentElement;
  }
  return window.scrollY > 0 || document.documentElement.scrollTop > 0;
}

export const SwipeToRefresh: React.FC<SwipeToRefreshProps> = ({
  children,
  onRefresh,
  threshold = 68,
  maxPull = 110,
  className = '',
}) => {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const horizontalRef = useRef(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [state, setState] = useState<PullState>('idle');

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (state === 'refreshing' || state === 'success' || canScrollUpFrom(event.target)) return;
    const touch = event.touches[0];
    if (!touch) return;
    startRef.current = { x: touch.clientX, y: touch.clientY };
    horizontalRef.current = false;
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = startRef.current;
    const touch = event.touches[0];
    if (!start || !touch || state === 'refreshing' || state === 'success') return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
      horizontalRef.current = true;
      startRef.current = null;
      setPullDistance(0);
      setState('idle');
      return;
    }
    if (horizontalRef.current || dy <= 0 || canScrollUpFrom(event.target)) return;

    if (event.cancelable) event.preventDefault();
    const distance = Math.min(dy, maxPull);
    setPullDistance(distance);
    setState('pulling');
  };

  const handleTouchEnd = async () => {
    startRef.current = null;
    if (state !== 'pulling') return;
    if (pullDistance < threshold) {
      setPullDistance(0);
      setState('idle');
      return;
    }

    setState('refreshing');
    setPullDistance(threshold);
    try {
      await onRefresh();
      setState('success');
      window.setTimeout(() => {
        setState('idle');
        setPullDistance(0);
      }, SUCCESS_DURATION_MS);
    } catch {
      setState('idle');
      setPullDistance(0);
    }
  };

  const handleTouchCancel = () => {
    startRef.current = null;
    setPullDistance(0);
    setState('idle');
  };

  const indicatorVisible = state !== 'idle';
  const indicatorLabel = state === 'refreshing'
    ? 'Đang làm mới'
    : state === 'success'
      ? 'Đã làm mới'
      : pullDistance >= threshold
        ? 'Thả tay để làm mới'
        : 'Kéo xuống để làm mới';

  return (
    <div
      className={`relative min-w-0 ${className}`}
      style={{ touchAction: 'pan-y', overscrollBehaviorY: 'contain' }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
    >
      <div
        aria-live="polite"
        aria-label={indicatorLabel}
        className="pointer-events-none absolute left-1/2 top-0 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700 shadow-lg ring-1 ring-slate-200 transition-[opacity,transform] duration-150 dark:bg-slate-900/95 dark:text-slate-100 dark:ring-slate-700"
        style={{
          opacity: indicatorVisible ? 1 : 0,
          transform: `translate(-50%, ${Math.max(0, pullDistance - 44)}px)`,
        }}
      >
        {state === 'refreshing' ? (
          <CircularProgress size={16} thickness={5} aria-label="Đang làm mới" />
        ) : state === 'success' ? (
          <Check size={16} className="text-emerald-500" aria-hidden="true" />
        ) : (
          <RefreshCw size={15} className={pullDistance >= threshold ? 'text-emerald-600' : 'text-slate-500'} aria-hidden="true" />
        )}
        <span>{indicatorLabel}</span>
      </div>
      {children}
    </div>
  );
};
