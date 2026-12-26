// ============================================================================
// VOCALFLOW KIDS — BRIGHT GAME LIBRARY
// Warm Bright Palette: #FFFDF7 • Single Featured Game Anchor • Clean Categories
// Refined Tiles with Crisp Silhouettes • Responsive Desktop/Tablet/Mobile Grid
// ============================================================================

import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { soundManager } from '../services/sound/KidsSoundManager';
import { kidsAudioManager } from '../services/audio/KidsAudioManager';
import { getKidsProgress, updateKidsProgress } from '../curriculum/curriculumProgress';
import {
  KIDS_GAMES_REGISTRY,
  KIDS_GAME_WORLDS,
  GameId,
} from '../data/games/gamesRegistry';
import { GameCard } from '../components/GameCard';
import { GameErrorBoundary } from '../components/kid-game';
import {
  ListenFindGame,
  ListenCatchGame,
  MemoryFlipGame,
  WordPopGame,
  SortMatchGame,
  AnimalHuntGame,
  PhonicsMonsterGame,
  TreasureMapGame,
  MountainClimbGame,
  MagicCastleGame,
  RocketWordsGame,
  SpeakUnlockGame,
  SimonSaysGame,
  BuildSentenceGame,
  StoryQuestGame,
  DressCharacterGame,
  CookingTimeGame,
  WordBuilderGame,
  WordCatcherGame,
  BossChallengeGame,
  AnimalRescueGame,
} from '../games';
import { Star, Flame, Play, Sparkles, Compass, ChevronRight, MapPin, ArrowUpRight } from 'lucide-react';

type GameCategoryFilter = 'all' | 'vocabulary' | 'memory' | 'listening' | 'reflex' | 'challenge';

interface CategoryTab {
  id: GameCategoryFilter;
  label: string;
}

const CATEGORIES: CategoryTab[] = [
  { id: 'all', label: 'Tất Cả' },
  { id: 'vocabulary', label: 'Từ Vựng' },
  { id: 'memory', label: 'Trí Nhớ' },
  { id: 'listening', label: 'Luyện Nghe' },
  { id: 'reflex', label: 'Phản Xạ' },
  { id: 'challenge', label: 'Thử Thách' },
];

const WORLD_PIN_POSITIONS: Record<string, { left: string; top: string }> = {
  nature: { left: '14%', top: '25%' },
  adventure: { left: '48%', top: '20%' },
  magic: { left: '82%', top: '23%' },
  starter: { left: '17%', top: '68%' },
  creativity: { left: '51%', top: '69%' },
  mastery: { left: '82%', top: '68%' },
};

export const KidsGamesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialGameParam = searchParams.get('game') as GameId | null;

  // Active game state
  const [activeGameId, setActiveGameId] = useState<GameId | null>(initialGameParam || null);
  const [selectedCategory, setSelectedCategory] = useState<GameCategoryFilter>('all');
  const [selectedWorldId, setSelectedWorldId] = useState(KIDS_GAME_WORLDS[0].id);

  // Kids progress
  const [progress, setProgress] = useState(() => getKidsProgress());

  // Listen to searchParams changes
  useEffect(() => {
    if (initialGameParam && KIDS_GAMES_REGISTRY.some((g) => g.id === initialGameParam)) {
      setActiveGameId(initialGameParam);
    } else if (!initialGameParam) {
      setActiveGameId(null);
    }
  }, [initialGameParam]);

  // Sync progress
  useEffect(() => {
    setProgress(getKidsProgress());
  }, [activeGameId]);

  const handleSelectGame = (gameId: GameId) => {
    soundManager.playPop();
    setActiveGameId(gameId);
    setSearchParams({ game: gameId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToCatalog = () => {
    soundManager.playWhoosh();
    setActiveGameId(null);
    setSearchParams({});
    kidsAudioManager.playGameAmbience('world');
    setProgress(getKidsProgress());
  };

  const handleAwardStars = (earnedStars: number) => {
    const current = getKidsProgress();
    const updated = {
      ...current,
      totalStars: (current.totalStars || 0) + earnedStars,
      xp: (current.xp || 0) + earnedStars * 10,
    };
    updateKidsProgress(updated);
    setProgress(updated);
  };

  // Next game sequence
  const getNextGameId = (currentId: GameId): GameId => {
    const sequence = KIDS_GAMES_REGISTRY.map((game) => game.id);
    const idx = sequence.indexOf(currentId);
    return sequence[(idx + 1 + sequence.length) % sequence.length] || sequence[0] || 'memory_flip';
  };

  // Filtered Games by Category
  const filteredGames = useMemo(() => {
    if (selectedCategory === 'all') return KIDS_GAMES_REGISTRY;
    if (selectedCategory === 'vocabulary') {
      return KIDS_GAMES_REGISTRY.filter((g) => g.category === 'vocabulary' || g.category === 'starter');
    }
    if (selectedCategory === 'memory') {
      return KIDS_GAMES_REGISTRY.filter((g) => g.category === 'memory' || g.skillType === 'memory');
    }
    if (selectedCategory === 'listening') {
      return KIDS_GAMES_REGISTRY.filter((g) => g.category === 'listening' || g.skillType === 'listening');
    }
    if (selectedCategory === 'reflex') {
      return KIDS_GAMES_REGISTRY.filter((g) => g.category === 'reflex' || g.category === 'nature');
    }
    if (selectedCategory === 'challenge') {
      return KIDS_GAMES_REGISTRY.filter(
        (g) => g.category === 'challenge' || g.category === 'mastery' || g.category === 'magic'
      );
    }
    return KIDS_GAMES_REGISTRY;
  }, [selectedCategory]);

  const selectedWorld = KIDS_GAME_WORLDS.find((world) => world.id === selectedWorldId) || KIDS_GAME_WORLDS[0];
  const selectedWorldGames = filteredGames.filter((game) => selectedWorld.gameIds.includes(game.id));

  // Render the selected active game component
  const renderActiveGame = () => {
    if (!activeGameId) return null;

    const commonProps = {
      onExit: handleBackToCatalog,
      onStarsAwarded: handleAwardStars,
      onNextGame: () => handleSelectGame(getNextGameId(activeGameId)),
    };

    switch (activeGameId) {
      case 'listen_find':
        return <ListenFindGame {...commonProps} />;
      case 'listen_catch':
        return <ListenCatchGame {...commonProps} />;
      case 'memory_flip':
      case 'match_cards':
        return <MemoryFlipGame {...commonProps} />;
      case 'word_pop':
      case 'balloon_pop':
        return <WordPopGame {...commonProps} />;
      case 'sort_match':
        return <SortMatchGame {...commonProps} />;
      case 'animal_hunt':
        return <AnimalHuntGame {...commonProps} />;
      case 'phonics_monster':
      case 'monster_snack_shop':
        return <PhonicsMonsterGame {...commonProps} />;
      case 'treasure_hunt':
      case 'treasure_island':
        return <TreasureMapGame {...commonProps} />;
      case 'mountain_climb':
        return <MountainClimbGame {...commonProps} />;
      case 'magic_castle':
        return <MagicCastleGame {...commonProps} />;
      case 'rocket_words':
      case 'sky_words':
      case 'space_rescue':
        return <RocketWordsGame {...commonProps} />;
      case 'speak_unlock':
        return <SpeakUnlockGame {...commonProps} />;
      case 'simon_says':
        return <SimonSaysGame {...commonProps} />;
      case 'build_sentence':
        return <BuildSentenceGame {...commonProps} />;
      case 'story_quest':
        return <StoryQuestGame {...commonProps} />;
      case 'dress_character':
        return <DressCharacterGame {...commonProps} />;
      case 'cooking_time':
        return <CookingTimeGame {...commonProps} />;
      case 'word_builder':
        return <WordBuilderGame {...commonProps} />;
      case 'word_catcher':
        return <WordCatcherGame {...commonProps} />;
      case 'boss_challenge':
        return <BossChallengeGame {...commonProps} />;
      case 'animal_rescue':
        return <AnimalRescueGame {...commonProps} />;
      default:
        return <ListenFindGame {...commonProps} />;
    }
  };

  // If a game is active: Render the FULL-BLEED GAME WORLD with Error Boundary protection
  if (activeGameId) {
    return (
      <GameErrorBoundary onExit={handleBackToCatalog}>
        <div className="w-full select-none flex flex-col items-center justify-center">
          {renderActiveGame()}
        </div>
      </GameErrorBoundary>
    );
  }

  // The map is the game library: select a region to reveal only its activities.
  return (
    <main className="mx-auto flex w-full max-w-[1380px] flex-col gap-6 px-3 pb-16 pt-3 sm:gap-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-2 text-sm font-black text-teal-800"><Compass className="h-4 w-4" /> VIVI'S WORLD</div>
          <h1 className="text-3xl font-black tracking-tight text-[#17345B] sm:text-5xl">Bản đồ phiêu lưu</h1>
          <p className="mt-1 text-sm font-semibold text-slate-600 sm:text-base">Chạm vào một vùng đất để chọn nhiệm vụ của con.</p>
        </div>
        <div className="flex gap-2">
          <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-amber-200 bg-amber-50 px-3 py-2 font-black text-amber-950"><Star className="h-4 w-4 fill-amber-400 text-amber-500" />{progress?.totalStars || 0}</div>
          <div className="inline-flex items-center gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50 px-3 py-2 font-black text-rose-900"><Flame className="h-4 w-4 fill-rose-500 text-rose-600" />{progress?.streakDays || 1} ngày</div>
        </div>
      </header>

      <section aria-label="Bản đồ sáu thế giới của Vivi" className="relative overflow-hidden rounded-[28px] border-[5px] border-white bg-sky-200 shadow-[0_12px_0_rgba(27,65,91,0.14)] ring-1 ring-sky-200">
        <img src="/assets/kid/worlds/vivi-six-world-map.webp" alt="Bản đồ đảo với sáu vùng đất nối bằng con đường chấm trắng" className="block aspect-[3/2] w-full object-cover" fetchPriority="high" />
        <div className="absolute inset-0 hidden md:block">
          {KIDS_GAME_WORLDS.map((world, index) => {
            const active = selectedWorldId === world.id;
            const position = WORLD_PIN_POSITIONS[world.id];
            return <button key={world.id} type="button" onClick={() => setSelectedWorldId(world.id)} style={{ left: position.left, top: position.top }} aria-pressed={active} className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left shadow-lg transition-all hover:-translate-y-[55%] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white ${active ? 'z-10 scale-110 border-amber-300 bg-[#17345B] text-white ring-4 ring-amber-300/60' : 'border-white/90 bg-white/95 text-[#17345B] hover:scale-105'}`}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xl">{world.icon}</span>
              <span className="min-w-0"><span className="block whitespace-nowrap text-[10px] font-black uppercase tracking-wide opacity-75">Vùng {index + 1}</span><span className="block max-w-40 truncate text-xs font-black">{world.nameVi}</span></span>
              <MapPin className={`h-4 w-4 shrink-0 ${active ? 'text-amber-300' : 'text-teal-700'}`} />
            </button>;
          })}
        </div>
        <div className="absolute bottom-2 left-2 rounded-xl border border-white/60 bg-[#17345B]/85 px-3 py-1.5 text-xs font-black text-white shadow-lg sm:bottom-4 sm:left-4 sm:text-sm"><span className="mr-1.5">🧭</span>Chọn một vùng để xem nhiệm vụ</div>
      </section>

      <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:hidden" aria-label="Chọn thế giới">
        {KIDS_GAME_WORLDS.map((world, index) => <button key={world.id} type="button" aria-pressed={selectedWorldId === world.id} onClick={() => setSelectedWorldId(world.id)} className={`flex min-h-14 items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left font-black transition ${selectedWorldId === world.id ? 'border-teal-700 bg-teal-800 text-white shadow-[0_4px_0_#0E3645]' : 'border-slate-200 bg-white text-[#17345B]'}`}><span className="text-xl">{world.icon}</span><span className="min-w-0 flex-1 truncate text-xs">{index + 1}. {world.nameVi}</span><ChevronRight className="h-4 w-4 shrink-0" /></button>)}
      </nav>

      <section className="overflow-hidden rounded-[26px] border-2 border-slate-200 bg-[#FFFEFB] p-4 shadow-[0_6px_0_rgba(23,52,91,0.08)] sm:p-6" aria-labelledby="selected-world-title">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-3">
            <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedWorld.gradient} text-3xl shadow-md`}>{selectedWorld.icon}</div>
            <div><div className="text-[11px] font-black uppercase tracking-[.14em] text-teal-800">Khu vực đang khám phá</div><h2 id="selected-world-title" className="text-xl font-black text-[#17345B] sm:text-3xl">{selectedWorld.nameVi}</h2><p className="mt-1 max-w-2xl text-sm font-semibold text-slate-600">{selectedWorld.descriptionVi}</p></div>
          </div>
          <div className="flex max-w-full flex-wrap gap-2 sm:justify-end" aria-label="Lọc trò chơi theo kỹ năng">{CATEGORIES.map((cat) => <button key={cat.id} type="button" aria-pressed={selectedCategory === cat.id} onClick={() => { soundManager.playPop(); setSelectedCategory(cat.id); }} className={`min-h-10 rounded-full border-2 px-3.5 text-xs font-black transition ${selectedCategory === cat.id ? 'border-[#17345B] bg-[#17345B] text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-500'}`}>{cat.label}</button>)}</div>
        </div>
        {selectedWorldGames.length > 0 ? <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{selectedWorldGames.map((game) => <GameCard key={game.id} game={game} onSelect={handleSelectGame} />)}</div> : <div className="mt-5 rounded-2xl border-2 border-dashed border-slate-300 p-7 text-center font-bold text-slate-700">Chặng này chưa có trò chơi phù hợp với bộ lọc. Chọn “Tất Cả” để xem lại nhé.</div>}
      </section>
    </main>
  );
};

export default KidsGamesPage;
