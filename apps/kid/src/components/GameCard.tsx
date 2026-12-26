// ============================================================================
// VOCALFLOW KIDS — REFINED GAME LIBRARY TILE
// Clear Silhouette • Radius: 18px • Crisp Border • Distinct Hover Elevation
// Artwork is HERO • Concise Legible Metadata • Clean 'Play →' Action
// ============================================================================

import React, { memo } from 'react';
import { GameDefinition } from '../data/games/gamesRegistry';
import { GameVisualTheme, getGameTheme } from '../data/games/gameThemes';
import { KidsIllustration } from '../assets/illustrations/KidsIllustration';
import { ArrowRight, Sparkles } from 'lucide-react';

interface GameCardProps {
  game: GameDefinition;
  theme?: GameVisualTheme;
  onSelect: (gameId: GameDefinition['id']) => void;
  isSelected?: boolean;
}

export const GameCard: React.FC<GameCardProps> = memo(({
  game,
  theme: customTheme,
  onSelect,
  isSelected = false,
}) => {
  const theme = customTheme || getGameTheme(game.id);

  return (
    <button
      type="button"
      onClick={() => onSelect(game.id)}
      aria-label={`Chơi ${game.titleVi}. ${game.descriptionVi}`}
      className={`group relative h-full min-h-[244px] w-full text-left flex flex-col rounded-[24px] bg-white transition-all duration-200 ease-out cursor-pointer select-none overflow-hidden border-2 border-slate-200 border-b-[6px] shadow-[0_5px_0px_rgba(23,52,91,0.12)] hover:shadow-[0_9px_0px_rgba(23,52,91,0.15)] hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-400/60 ${
        isSelected
          ? 'border-indigo-600 border-b-indigo-900 ring-4 ring-indigo-400/50'
          : 'hover:border-emerald-500'
      }`}
    >
      <div
        className={`relative h-[132px] sm:h-[148px] w-full ${theme.heroCanvasBg} flex items-center justify-center p-3 overflow-hidden border-b border-slate-100`}
      >
        <div
          className={`absolute w-28 h-28 rounded-full ${theme.heroBlobBg} blur-xl opacity-60 group-hover:scale-110 group-hover:opacity-85 transition-all duration-300`}
        />
        <span className="absolute left-3 top-3 z-20 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black tracking-wide text-slate-700 shadow-sm">
          NHIỆM VỤ {String(game.gameNumber).padStart(2, '0')}
        </span>
        <div className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 flex items-center justify-center transform transition-transform duration-200 ease-out group-hover:scale-110 filter drop-shadow-[0_8px_15px_rgba(0,0,0,0.14)]">
          <KidsIllustration
            name={theme.illustration}
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-between p-3.5 sm:p-4 bg-white group-hover:bg-[#FBFFFC] transition-colors gap-3">
        <div>
          <h4 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug group-hover:text-emerald-800 transition-colors">
            {game.titleVi}
          </h4>
          <p className="text-[11px] font-black uppercase tracking-wide text-slate-500 mt-0.5">{game.titleEn}</p>
          <p className="text-xs sm:text-sm font-semibold text-slate-600 leading-snug mt-1 line-clamp-2 min-h-[2.5em]">{game.descriptionVi}</p>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="truncate">{game.difficultyVi || 'Cùng khám phá'}</span>
          </div>
          <div className="inline-flex min-h-10 items-center gap-1.5 px-3.5 rounded-full bg-emerald-100 group-hover:bg-emerald-700 text-emerald-950 group-hover:text-white text-sm font-black transition-colors">
            <span>Chơi</span><ArrowRight className="w-4 h-4 transform group-hover:translate-x-0.5 transition-transform" />
          </div>
        </div>
      </div>
    </button>
  );
});

export default GameCard;
