// ============================================================================
// GAME 20: BOSS CHALLENGE (THỬ THÁCH BOSS TRI THỨC)
// Comprehensive 5-Phase Review • Friendly Dino / Dragon • Non-Violent Friendship Transformation
// ============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import { Volume2, Sparkles, Heart, Trophy, Check, Flame } from 'lucide-react';
import { KidsGameWrapper } from '../core/KidsGameWrapper';
import { KIDS_GAMES_REGISTRY } from '../../data/games/gamesRegistry';
import { soundManager } from '../../services/sound/KidsSoundManager';
import { voiceService } from '../../services/voice/voiceService';

interface BossPhase {
  phaseNumber: number;
  skillName: string;
  questionEn: string;
  questionVi: string;
  options: { label: string; icon: string; isCorrect: boolean }[];
}

const BOSS_PHASES: BossPhase[] = [
  {
    phaseNumber: 1,
    skillName: 'Nghe từ',
    questionEn: 'Find the elephant',
    questionVi: 'Bé hãy tìm chú voi khổng lồ',
    options: [
      { label: 'Lion', icon: '🦁', isCorrect: false },
      { label: 'Elephant', icon: '🐘', isCorrect: true },
      { label: 'Cat', icon: '🐱', isCorrect: false },
    ],
  },
  {
    phaseNumber: 2,
    skillName: 'Viết đúng',
    questionEn: 'Choose the correct spelling for apple',
    questionVi: 'Chọn cách viết đúng của quả táo',
    options: [
      { label: 'Apple', icon: '🍎', isCorrect: true },
      { label: 'Aple', icon: '🍎', isCorrect: false },
      { label: 'Appel', icon: '🍎', isCorrect: false },
    ],
  },
  {
    phaseNumber: 3,
    skillName: 'Ghép ý thành câu',
    questionEn: 'Build a sentence about liking animals.',
    questionVi: 'Chạm các từ để nói rằng con thích động vật.',
    options: [
      { label: 'I like animals', icon: '🐾', isCorrect: true },
      { label: 'I sleep', icon: '💤', isCorrect: false },
      { label: 'See moon', icon: '🌙', isCorrect: false },
    ],
  },
  {
    phaseNumber: 4,
    skillName: 'Đọc hiểu',
    questionEn: 'The sun is yellow. Choose the matching picture.',
    questionVi: 'Mặt trời màu vàng. Chọn bức tranh phù hợp.',
    options: [
      { label: 'Sunny day', icon: '☀️', isCorrect: true },
      { label: 'Rainy day', icon: '🌧️', isCorrect: false },
      { label: 'Snowy day', icon: '❄️', isCorrect: false },
    ],
  },
  {
    phaseNumber: 5,
    skillName: 'Từ vựng cuối',
    questionEn: 'Which word means a person who cares about you?',
    questionVi: 'Từ nào chỉ một người luôn quan tâm đến con?',
    options: [
      { label: 'Friend', icon: '🧒', isCorrect: true },
      { label: 'Cloud', icon: '☁️', isCorrect: false },
      { label: 'Shoe', icon: '👟', isCorrect: false },
    ],
  },
];

interface BossChallengeGameProps {
  onExit: () => void;
  onStarsAwarded?: (stars: number) => void;
  onNextGame?: () => void;
}

export const BossChallengeGame: React.FC<BossChallengeGameProps> = ({
  onExit,
  onStarsAwarded,
  onNextGame,
}) => {
  const gameDef = KIDS_GAMES_REGISTRY.find((g) => g.id === 'boss_challenge') || KIDS_GAMES_REGISTRY[19];

  const TOTAL_PHASES = 5;
  const [currentPhaseIndex, setCurrentPhaseIndex] = useState(0);
  const [starsEarned, setStarsEarned] = useState(0);
  const currentPhase = BOSS_PHASES[currentPhaseIndex];

  const [isBossFriendly, setIsBossFriendly] = useState(false);
  const [isPhaseCompleted, setIsPhaseCompleted] = useState(false);
  const [isGameComplete, setIsGameComplete] = useState(false);
  const [isReadyToContinue, setIsReadyToContinue] = useState(false);
  const [sentenceTiles, setSentenceTiles] = useState<string[]>([]);
  const [praiseVi, setPraiseVi] = useState('Bé vượt qua thử thách rất xuất sắc!');

  // Initialize phase
  const initPhase = useCallback((phaseIdx: number) => {
    setIsPhaseCompleted(false);
    setIsReadyToContinue(false);
    setSentenceTiles([]);
  }, []);

  useEffect(() => {
    initPhase(0);
  }, [initPhase]);

  const handleContinueRound = () => {
    soundManager.play('pop');
    if (currentPhaseIndex < TOTAL_PHASES - 1) {
      const nextIdx = currentPhaseIndex + 1;
      setCurrentPhaseIndex(nextIdx);
      initPhase(nextIdx);
    } else {
      setIsBossFriendly(true);
      setIsGameComplete(true);
      soundManager.play('celebration');
    }
  };

  const completePhase = (spokenAnswer: string) => {
    if (isPhaseCompleted || isReadyToContinue) return;
    // PHASE PASSED!
    setIsPhaseCompleted(true);
    soundManager.play('star_burst');
    soundManager.play('correct');

    const earned = 4;
    setStarsEarned((prev) => prev + earned);
    if (onStarsAwarded) onStarsAwarded(earned);

    const praise = `Giỏi quá! Bé đã vượt qua ${currentPhase.skillName}!`;
    setPraiseVi(praise);

    voiceService.speakWord(spokenAnswer, {
      onEnd: () => {
        voiceService.speakVietnamese(praise, {
          onEnd: () => {
            if (currentPhaseIndex < TOTAL_PHASES - 1) {
              setIsReadyToContinue(true);
            } else {
              // BOSS DEFEATED -> BECOMES BEST FRIEND!
              setIsBossFriendly(true);
              setIsGameComplete(true);
              soundManager.play('celebration');
              voiceService.speakVietnamese('Tuyệt vời! Boss Khủng Long đã trở thành bạn thân của bé!');
            }
          },
        });
      },
    });
  };

  const handleChooseOption = (opt: { label: string; icon: string; isCorrect: boolean }) => {
    if (isPhaseCompleted || isReadyToContinue) return;
    if (opt.isCorrect) {
      completePhase(opt.label);
    } else {
      soundManager.play('wrong');
      voiceService.speakVietnamese('Chưa đúng rồi. Nghe lại manh mối rồi thử tiếp nhé!');
    }
  };

  const handleSentenceTile = (word: string) => {
    if (isPhaseCompleted || isReadyToContinue || sentenceTiles.length >= 3) return;
    const next = [...sentenceTiles, word];
    setSentenceTiles(next);
    if (next.length === 3) {
      if (next.join(' ').toLowerCase() === 'i like animals') {
        completePhase('I like animals');
      } else {
        soundManager.play('wrong');
        voiceService.speakVietnamese('Bé thử tìm từ chỉ sở thích rồi xếp lại nhé!');
        window.setTimeout(() => setSentenceTiles([]), 650);
      }
    }
  };

  const trustGained = Math.min(TOTAL_PHASES, currentPhaseIndex + (isPhaseCompleted || isBossFriendly ? 1 : 0));

  return (
    <KidsGameWrapper
      game={gameDef}
      currentRound={currentPhaseIndex + 1}
      totalRounds={TOTAL_PHASES}
      starsEarned={starsEarned}
      instructionEn={currentPhase.questionEn}
      instructionVi={currentPhase.questionVi}
      onExit={onExit}
      onNextGame={onNextGame}
      onPlayAgain={() => {
        setCurrentPhaseIndex(0);
        setIsBossFriendly(false);
        setStarsEarned(0);
        setIsGameComplete(false);
        setIsReadyToContinue(false);
        initPhase(0);
      }}
      isGameComplete={isGameComplete}
      isReadyToContinue={isReadyToContinue}
      onContinueRound={handleContinueRound}
      praiseVi={praiseVi}
      onReplayAudio={() => voiceService.speakEnglish(currentPhase.questionEn)}
    >
      <div className="relative w-full aspect-[800/520] max-h-[65vh] mx-auto rounded-3xl overflow-hidden bg-gradient-to-b from-amber-200 via-rose-100 to-indigo-100 select-none flex flex-col justify-between p-6">
        {/* Phase Progress Top Banner */}
        <div className="text-center z-10">
          <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-white/95 border-2 border-amber-400 shadow-md">
            <span className="text-2xl animate-bounce">
              {isBossFriendly ? '❤️' : '🐲'}
            </span>
            <span className="text-sm sm:text-base font-black text-slate-900">
              CHẶNG {currentPhaseIndex + 1}/5: <span className="text-amber-700 underline">{currentPhase.skillName}</span>
            </span>
          </div>
        </div>

        {/* Big Boss Dino / Dragon Stage */}
        <div className="relative flex flex-col items-center justify-center my-auto z-10">
          <div
            className={`w-48 h-48 sm:w-56 sm:h-56 rounded-full bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 border-4 border-white shadow-2xl flex flex-col items-center justify-center relative transition-all duration-700 ${
              isBossFriendly ? 'scale-125 animate-bounce' : 'animate-pulse'
            }`}
          >
            {/* Boss Character Graphic */}
            <span className="text-7xl sm:text-8xl">
              {isBossFriendly ? '🦖' : '🐲'}
            </span>

            {/* Boss Heart when Friendly */}
            {isBossFriendly && (
              <div className="absolute -top-3 -right-3 text-4xl animate-ping">
                ❤️
              </div>
            )}
          </div>

          <span className="text-xs font-black text-amber-950 bg-white/95 px-4 py-1 rounded-full mt-3 border border-amber-300 shadow-md">
            {isBossFriendly ? '❤️ Bạn Khủng Long Tri Thức ❤️' : 'Boss Tri Thức Đang Thử Thách Bé!'}
          </span>
          <div className="mt-3 flex items-center gap-1.5 rounded-full border border-rose-200 bg-white/90 px-3 py-1.5" role="status" aria-label={`${trustGained} trên ${TOTAL_PHASES} trái tim tình bạn đã sáng`}>
            <span className="mr-1 text-[10px] font-black text-slate-700">TÌNH BẠN</span>
            {Array.from({ length: TOTAL_PHASES }).map((_, index) => {
              const isEarned = index < trustGained;
              return <Heart key={index} className={`h-4 w-4 ${isEarned ? 'fill-rose-500 text-rose-600' : 'fill-slate-100 text-slate-300'}`} aria-hidden="true" />;
            })}
          </div>
        </div>

        {/* Each phase uses its own action: phase three builds a sentence with word tiles. */}
        {currentPhaseIndex === 2 ? <div className="z-10 mx-auto w-full max-w-xl rounded-3xl border-2 border-white/80 bg-white/90 p-4 shadow-xl">
          <div className="mb-3 flex min-h-12 flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-2" aria-live="polite">
            {sentenceTiles.length ? sentenceTiles.map((word, index) => <button key={`${word}-${index}`} type="button" onClick={() => setSentenceTiles((previous) => previous.filter((_, i) => i !== index))} className="min-h-10 rounded-xl bg-white px-3 font-black text-slate-900 shadow">{word}</button>) : <span className="text-xs font-bold text-slate-500">Câu sẽ hiện ở đây</span>}
          </div>
          <div className="grid grid-cols-3 gap-2">{['animals', 'See', 'I', 'moon', 'like', 'sleep'].map((word, index) => <button key={`${word}-${index}`} type="button" disabled={isPhaseCompleted} onClick={() => handleSentenceTile(word)} className="min-h-12 rounded-xl border-2 border-indigo-200 bg-white px-2 font-black text-indigo-950 shadow-[0_3px_0_#d7def0] transition hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50">{word}</button>)}</div>
        </div> : <div className="grid w-full max-w-xl grid-cols-3 gap-3 sm:gap-6">
          {currentPhase.options.map((opt, idx) => (
            <button
              key={idx}
              onClick={() => handleChooseOption(opt)}
              disabled={isPhaseCompleted}
              className="p-3 sm:p-4 rounded-3xl bg-white hover:bg-amber-100 border-2 border-amber-300 hover:border-amber-500 shadow-lg flex flex-col items-center justify-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95"
            >
              <span className="text-4xl sm:text-5xl">{opt.icon}</span>
              <span className="text-xs sm:text-sm font-black text-slate-800 mt-1">
                {opt.label}
              </span>
            </button>
          ))}
        </div>}
      </div>
    </KidsGameWrapper>
  );
};
