// ============================================================================
// GAME FEEDBACK — LIGHTWEIGHT CELEBRATION & FEEDBACK
// Gentle GPU particles • Praise banner • Non-intrusive 60fps
// ============================================================================

import React, { memo, useEffect } from 'react';
import { Sparkles, CheckCircle2, RotateCcw } from 'lucide-react';
import { playCorrectSound, playWrongSound } from '@vocabflow/shared';

interface GameFeedbackProps {
  status: 'correct' | 'wrong' | null;
  praiseText?: string;
  className?: string;
}

export const GameFeedback: React.FC<GameFeedbackProps> = memo(({
  status,
  praiseText,
  className = '',
}) => {
  useEffect(() => {
    if (status === 'correct') {
      playCorrectSound();
    } else if (status === 'wrong') {
      playWrongSound();
    }
  }, [status]);

  if (!status) return null;

  if (status === 'correct') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-700 text-white font-black text-sm sm:text-base shadow-md motion-safe:animate-[scaleUp_0.2s_ease-out] select-none ${className}`}
      >
        <Sparkles className="w-5 h-5 text-amber-300 animate-spin [animation-duration:3s]" />
        <span>{praiseText || 'Chính xác! Bé giỏi lắm! 🎉'}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-rose-700 text-white font-black text-sm sm:text-base shadow-md motion-safe:animate-[shake_0.4s_ease-in-out] select-none ${className}`}
    >
      <RotateCcw className="w-5 h-5 text-white" />
      <span>{praiseText || 'Thử lại lần nữa nào bé ơi! 💪'}</span>
    </div>
  );
});
