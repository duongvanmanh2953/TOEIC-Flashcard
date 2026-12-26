// ============================================================================
// GAME HEADER — UNIFIED COMPACT GAME HUD
// Height: 60px (desktop), 52px (mobile) • Standardized HUD across all 20 games
// Exit modal trigger • Audio toggle • Progress • Hearts / Stars
// ============================================================================

import React, { memo } from 'react';
import {
  ArrowLeft,
  Volume2,
  VolumeX,
  Pause,
  Star,
  Heart,
  Flame,
} from 'lucide-react';
import { GameProgress } from './GameProgress';
import { soundManager } from '../../services/sound/KidsSoundManager';

interface GameHeaderProps {
  title: string;
  icon?: React.ReactNode;
  currentRound?: number;
  totalRounds?: number;
  score?: number;
  lives?: number;
  maxLives?: number;
  streak?: number;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onExitClick: () => void;
  onPauseClick?: () => void;
  className?: string;
}

export const GameHeader: React.FC<GameHeaderProps> = memo(({
  title,
  icon,
  currentRound = 1,
  totalRounds = 5,
  score = 0,
  lives,
  maxLives = 3,
  streak = 0,
  isMuted = false,
  onToggleMute,
  onExitClick,
  onPauseClick,
  className = '',
}) => {
  return (
    <header
      className={`min-h-[60px] px-2.5 sm:px-5 w-full flex items-center justify-between gap-2 shrink-0 select-none bg-[#FFFDF7] border-b-2 border-[#E9E2D5] shadow-sm z-30 transition-all ${className}`}
    >
      {/* LEFT: Exit button & Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={() => {
            soundManager.playPop();
            onExitClick();
          }}
          className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white hover:bg-sky-50 text-slate-800 active:scale-95 transition-transform cursor-pointer border-2 border-slate-200 shrink-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300"
          aria-label="Quay lại danh sách trò chơi"
          title="Thoát trò chơi"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          {icon && <span className="shrink-0 text-xl hidden xs:inline-flex">{icon}</span>}
          <h1 className="text-xs sm:text-base font-black text-slate-900 truncate tracking-tight">
            {title}
          </h1>
        </div>
      </div>

      {/* CENTER: Compact Progress Bar */}
      {totalRounds > 0 && (
        <div className="flex items-center justify-center min-w-0">
          <GameProgress current={currentRound} total={totalRounds} className="gap-1 sm:gap-2" />
        </div>
      )}

      {/* RIGHT: Score, Lives, Sound, Pause */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Streak Flame */}
        {streak > 1 && (
          <div className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-50 text-orange-600 border border-orange-200 text-xs font-black">
            <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-500 animate-pulse" />
            <span>{streak}</span>
          </div>
        )}

        {/* Lives (if enabled) */}
        {typeof lives === 'number' && (
          <div className="flex items-center gap-0.5 sm:gap-1 px-2 py-1 rounded-full bg-rose-50 border border-rose-200">
            {Array.from({ length: maxLives }).map((_, i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                  i < lives
                    ? 'fill-rose-500 text-rose-500'
                    : 'fill-slate-200 text-slate-300'
                }`}
              />
            ))}
          </div>
        )}

        {/* Star / Score Badge */}
        <div aria-label={`${score} sao đã nhận trong trò chơi`} className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 font-black text-xs sm:text-sm">
          <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          <span>{score}</span><span className="hidden sm:inline">sao</span>
        </div>

        {/* Audio Mute/Unmute Button */}
        {onToggleMute && (
          <button
            type="button"
            onClick={onToggleMute}
            className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white hover:bg-sky-50 text-slate-700 active:scale-95 transition-transform cursor-pointer border-2 border-slate-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300"
            title={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-600" />
            )}
          </button>
        )}

        {/* Pause Button (if provided) */}
        {onPauseClick && (
          <button
            type="button"
            onClick={onPauseClick}
            className="w-11 h-11 rounded-2xl flex items-center justify-center bg-white hover:bg-sky-50 text-slate-700 active:scale-95 transition-transform cursor-pointer border-2 border-slate-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-300"
            title="Tạm dừng"
            aria-label="Tạm dừng trò chơi"
          >
            <Pause className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
});
