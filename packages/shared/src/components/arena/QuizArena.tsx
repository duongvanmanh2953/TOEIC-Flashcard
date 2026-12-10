import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  Lock,
  LogOut,
  Radio,
  Settings,
  Shield,
  ShieldCheck,
  Square,
  Users,
  Volume2,
  X,
  Sparkles,
  Palette,
  Crown,
  VolumeX,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Flag,
  ChevronLeft,
  ChevronRight,
  SkipForward,
  FileCheck,
  Pause,
  Play,
  Grid,
  Clock,
  Zap,
  AlertCircle,
  BookOpen,
  Diamond,
  Moon,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import { playCountdownTickSound } from '../../utils/feedbackSound';
import { enableCeremonyAudio, playCeremonyAudio, stopCeremonyAudio } from './ceremonyAudio';
import { VocabFlowLogo } from '../VocabFlowLogo';
import { ChampionshipCup, type TrophyTier } from './ChampionshipCup';
import { FireworksLayer } from './FireworksLayer';
import { UserAvatar } from './UserAvatar';
import { BattleQuestionMap } from './BattleQuestionMap';
import { ScoreReconciliationModal } from './ScoreReconciliationModal';
import { QuestionReviewModal } from './QuestionReviewModal';
import './quiz-arena.css';
import type { QuizPlayerReview } from './QuizExamScreen';

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFFICULTY_LABEL = ['Cơ bản', 'Trung bình', 'Nâng cao'];
const format = new Intl.NumberFormat('vi-VN');
const time = (seconds = 0) => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
const choice = (text: string) => text.replace(/^[ABCD][.):]\s*/i, '');

export type ArenaTheme = 'midnight-indigo' | 'cyberpunk' | 'gold-royalty' | 'esports-pro' | 'emerald-matrix';

export const ARENA_THEMES: { id: ArenaTheme; label: string; icon: typeof Crown }[] = [
  { id: 'midnight-indigo', label: 'Midnight Indigo', icon: Moon },
  { id: 'cyberpunk', label: 'Neon Cyberpunk', icon: Zap },
  { id: 'gold-royalty', label: 'Hoàng Gia Bảng Vàng', icon: Crown },
  { id: 'esports-pro', label: 'Esports Pro', icon: Trophy },
  { id: 'emerald-matrix', label: 'Emerald Matrix', icon: Diamond },
];

export interface QuizArenaPlayer {
  userId: string;
  displayName: string;
  username?: string;
  avatar?: string;
  score: number;
  rank?: number;
  correctCount?: number;
  answeredCount?: number;
  streak?: number;
  bestStreak?: number;
  isCurrentUser?: boolean;
}

export interface QuizArenaComment {
  eventId: string;
  displayName: string;
  avatarUrl?: string;
  commentText: string;
  username?: string;
  accepted?: boolean;
  scoreAdded?: number;
  points?: number;
  isCorrect?: boolean;
}

export interface QuizArenaReward {
  commenterId: string;
  displayName: string;
  points: number;
  rank: number;
  avatarUrl?: string;
  responseTimeMs?: number;
}

export interface QuizRoomDraft {
  isLiveMode?: boolean;
  settings?: {
    gameplayFormat?: 'ROUND_BY_ROUND' | 'EXAM' | 'TIMED_RUN';
    examTotalSeconds?: number;
    showFinalLeaderboard?: boolean;
    useSpeedBonus?: boolean;
    roundUntimed?: boolean;
    showLeaderboard?: boolean;
    showAnswerAfterEach?: boolean;
    allowSpectators?: boolean;
    wrongPoints?: number;
    revealSec?: number;
    showExplanation?: boolean;
    chartSec?: number;
    rankingSec?: number;
    liveBasePoints?: number;
    speedPoints?: number[];
  };
  startsAt?: number | null;
  endsAt?: number | null;
  questions: Array<{
    durationSec?: number;
    points?: number;
    imageUrl?: string;
    audioUrl?: string;
    id: string;
    prompt: string;
    options?: string[];
    correctOptionIndex?: number;
    correctAnswer?: string;
    explanation?: string;
  }>;
}

export type Phase = 'answer' | 'poll' | 'reveal' | 'explain' | 'ranking';

export interface QuizRoomConfig {
  explainDurationSec?: number;
  revealDurationSec?: number;
  showComments?: boolean;
  showPollRatio?: boolean;
  showLeaderboard?: boolean;
  showExplanation?: boolean;
  showTopScorers?: boolean;
  showMyScore?: boolean;
  showParticipants?: boolean;
  allowNextQuestion?: boolean;
  hasQuestionPalette?: boolean;
  hasQuestionMatrix?: boolean;
  isCustomRoom?: boolean;
  allowFlagQuestion?: boolean;
  allowSkipQuestion?: boolean;
  allowEarlySubmit?: boolean;
  gameplayFormat?: 'ROUND_BY_ROUND' | 'EXAM' | 'TIMED_RUN';
  inputMode?: 'CHOICE' | 'TEXT' | 'HYBRID';
  examTotalSeconds?: number;
}

export interface QuizExamState {
  examTimeRemaining?: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  questions?: Array<{ id: string; prompt: string; options?: string[]; difficulty?: number }>;
  answers?: Record<number, number | string>;
  flagged?: Record<number, boolean>;
  onSelectQuestion?: (index: number) => void;
  onToggleFlag?: (index: number) => void;
  onSkip?: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onSubmitExam?: () => void;
}

export interface QuizArenaHistoryItem {
  round: number;
  part?: string | number;
  questionId?: string;
  prompt: string;
  options?: string[];
  selectedOptionIndex?: number | null;
  selectedText?: string;
  correctOptionIndex?: number;
  correctAnswer?: string;
  isCorrect?: boolean;
  scoreEarned?: number;
  explanation?: string;
  skipped?: boolean;
}

export interface QuizArenaProps {
  mode: 'live' | 'battle';
  title: string;
  hostName?: string;
  participants?: QuizArenaPlayer[];
  connected: boolean;
  round: number;
  total: number;
  seconds: number;
  duration: number;
  resultSeconds?: number | null;
  livePhase?: Phase;
  livePhaseSeconds?: number;
  elapsed: number;
  paused?: boolean;
  untimed?: boolean;
  question: { id: string; prompt: string; options?: string[]; imageUrl?: string; category?: string; difficulty?: number; part?: string | number };
  ranking: QuizArenaPlayer[];
  audience?: number | null;
  comments?: QuizArenaComment[];
  votes?: Record<string, number>;
  rewards?: QuizArenaReward[];
  correctIndex?: number;
  correctAnswer?: string;
  explanation?: string;
  player?: QuizArenaPlayer | null;
  selected?: number | null;
  evaluation?: { isCorrect: boolean; score: number } | null;
  submitted?: boolean;
  skipped?: boolean;
  disabled?: boolean;
  tiktokConnected?: boolean;
  theme?: ArenaTheme;
  onThemeChange?: (theme: ArenaTheme) => void;
  onAnswer?: (index: number) => void;
  onText?: (answer: string) => void;
  onLogin?: () => void;
  onAudio?: () => void;
  onLeave: () => void;
  sound?: { enabled: boolean; onToggle: () => void };
  host?: { onSettings?: () => void; onEnd?: () => void; onPause?: () => void; onResume?: () => void };
  config?: QuizRoomConfig;
  examState?: QuizExamState;
  history?: QuizArenaHistoryItem[];
}

function AmbientMeshCanvas() {
  return (
    <div className="qa-ambient-canvas" aria-hidden="true">
      <div className="qa-mesh-orb qa-mesh-cyan" />
      <div className="qa-mesh-orb qa-mesh-indigo" />
      <div className="qa-mesh-orb qa-mesh-peach" />
    </div>
  );
}

function Avatar({ name, src, size = 'md' }: { name: string; src?: string; size?: 'sm' | 'md' | 'lg' }) {
  const avatarSize = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md';
  return <UserAvatar name={name} src={src} size={avatarSize} />;
}

function HostControls({ host }: { host: NonNullable<QuizArenaProps['host']> }) {
  return (
    <>
      {host.onSettings && <button type="button" title="Cấu hình TikTok Live" aria-label="Cấu hình TikTok Live" onClick={host.onSettings}><Settings size={17} /></button>}
      {host.onPause && <button type="button" title="Tạm dừng" aria-label="Tạm dừng" onClick={host.onPause}><Pause size={16} /></button>}
      {host.onResume && <button type="button" title="Tiếp tục" aria-label="Tiếp tục" onClick={host.onResume}><Play size={16} /></button>}
      {host.onEnd && <button type="button" title="Kết thúc phiên" aria-label="Kết thúc phiên" onClick={host.onEnd}><Square size={16} /></button>}
    </>
  );
}

function QuizHeader({
  mode,
  hostName,
  title,
  connected,
  audience,
  paused,
  tiktokConnected,
  host,
  sound,
  onLeave,
  sessionLabel,
  history,
  total,
  onOpenHistory,
}: Pick<QuizArenaProps, 'mode' | 'title' | 'hostName' | 'connected' | 'audience' | 'paused' | 'tiktokConnected' | 'host' | 'sound' | 'onLeave'> & {
  sessionLabel?: string;
  history?: QuizArenaHistoryItem[];
  total?: number;
  onOpenHistory?: () => void;
}) {
  const live = mode === 'live';
  return (
    <header className="qa-header">
      <div className="qa-brand">
        <VocabFlowLogo size="sm" alt="" />
        <span>VocabFlow AI</span>
      </div>
      <div className="qa-room">
        <span>{title}</span>
        <span className="qa-mode">
          {live ? <Radio size={13} strokeWidth={1.75} /> : <Shield size={13} strokeWidth={1.75} />}
          {live ? 'Live' : 'Battle'}
        </span>
        {hostName && <small className="qa-host-name">Chủ phòng · {hostName}</small>}
      </div>
      <div className="qa-header-meta">
        {!live && onOpenHistory && (
          <button
            type="button"
            className="qa-history-btn qa-specular"
            aria-label="Xem lịch sử câu trả lời"
            onClick={onOpenHistory}
            title="Xem danh sách câu đã trả lời và kết quả đúng/sai"
          >
            <FileCheck size={16} />
            <span className="qa-history-btn-label">Lịch sử ({history?.length ?? 0}/{total ?? 0})</span>
            {(history?.length ?? 0) > 0 && (
              <span className="qa-history-badge">
                <Check size={12} strokeWidth={1.75} aria-hidden="true" />
                {history?.filter((h) => h.isCorrect).length}
              </span>
            )}
          </button>
        )}
        {audience != null && (
          <span title={live ? 'Khán giả' : 'Người chơi'}>
            <Users size={15} />
            {format.format(audience)}
          </span>
        )}
        <span className="qa-connection" data-offline={!connected}>
          <i />
          {!connected ? 'Mất kết nối phòng' : paused ? 'Tạm dừng' : sessionLabel ?? (live && tiktokConnected ? 'Live' : 'Đang diễn ra')}
        </span>
        {sound && <button type="button" aria-label="Nhạc nền" aria-pressed={sound.enabled} onClick={sound.onToggle}>
          {sound.enabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>}
        {host && <HostControls host={host} />}
        <button type="button" aria-label="Rời phòng" title="Rời phòng" onClick={onLeave}>
          <LogOut size={17} />
        </button>
      </div>
    </header>
  );
}

function CountdownTimer({ seconds, duration }: { seconds: number; duration: number }) {
  const fraction = Math.min(1, Math.max(0, seconds / Math.max(1, duration)));
  const isUrgent = seconds <= 5 && seconds > 0;
  const isCritical = seconds <= 3 && seconds > 0;
  const tone = isUrgent ? 'coral' : fraction > 0.5 ? 'mint' : fraction > 0.25 ? 'amber' : 'orange';

  const size = 56;
  const strokeWidth = 3.5;
  const center = size / 2;
  const radius = center - strokeWidth - 1;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - fraction);

  return (
    <div
      className={`qa-clock qa-clock-circle ${isUrgent ? 'qa-clock-urgent' : ''}`}
      data-tone={tone}
      data-warning={isUrgent}
      data-urgent={isCritical}
      role="timer"
      aria-label={seconds + ' giây'}
    >
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="-rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke="rgba(255, 255, 255, 0.12)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          className="qa-clock-progress-ring"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <div className="qa-clock-content">
        <strong className="qa-clock-num">{String(seconds).padStart(2, '0')}</strong>
        <small className="qa-clock-unit" aria-hidden="true">Giây</small>
      </div>
    </div>
  );
}

function QuizProgress({
  props,
  phase,
  history,
  onOpenHistory,
}: {
  props: QuizArenaProps;
  phase: Phase;
  history?: QuizArenaHistoryItem[];
  onOpenHistory?: () => void;
}) {
  const { round, total, seconds, duration, resultSeconds, paused, question, examState, config } = props;
  const summaryPhase = resultSeconds != null;
  const label = paused
    ? 'Tạm dừng'
    : props.mode === 'live' && !summaryPhase && props.tiktokConnected === false
    ? 'TikTok mất kết nối'
    : resultSeconds === 0
    ? 'Chuyển câu'
    : { answer: props.mode === 'live' && seconds <= 0 ? 'Đã khóa bình luận' : 'Đang trả lời', poll: 'Tỷ lệ đáp án', reveal: 'Công bố đáp án', explain: 'Giải thích', ranking: 'Top 10' }[phase];
  const summary = summaryPhase;
  const explainDuration = config?.explainDurationSec ?? 5;
  const remaining = props.livePhaseSeconds ?? (summary ? (phase === 'reveal' ? resultSeconds - explainDuration : resultSeconds) : seconds);
  const isFlagged = examState?.flagged?.[examState.currentQuestionIndex];
  const fraction = Math.min(1, Math.max(0, remaining / Math.max(1, duration)));
  const isUrgent = remaining <= 5 && remaining > 0;
  const isNormalRoomOrExam = Boolean(
    config?.gameplayFormat === 'EXAM' ||
    config?.hasQuestionPalette === true ||
    config?.hasQuestionMatrix === true ||
    config?.isCustomRoom === true
  );

  return (
    <div className="qa-progress">
      {/* Cụm Trái: Mode Pill + Question Counter + Answered Ribbon (Chỉ hiện ribbon khi ở phòng thường / đề thi) */}
      <div className="qa-progress-info">
        <div className="qa-progress-title-row">
          <span className="qa-hud-mode-pill">
            <i className={`qa-hud-mode-dot ${props.mode === 'live' ? 'live' : config?.gameplayFormat === 'EXAM' ? 'exam' : 'battle'}`} />
            <span>{props.mode === 'live' ? 'TikTok Live' : config?.gameplayFormat === 'EXAM' ? 'Đề thi' : 'Đấu trường phản xạ'}</span>
          </span>
          <span className="qa-hud-counter">
            <strong>Câu {round}</strong>
            <span> / {total}</span>
          </span>
        </div>
        {isNormalRoomOrExam && total > 1 && (
          <div className="qa-answered-ribbon" role="region" aria-label="Tiến độ từng câu">
            {Array.from({ length: total }).map((_, idx) => {
              const rNum = idx + 1;
              const item = history?.find((h) => h.round === rNum);
              const isCurrent = rNum === round;
              const isPast = rNum < round;
              const isCorrect = item?.isCorrect;
              const isSkipped = item?.skipped || (isPast && (item?.selectedOptionIndex === null || item?.selectedOptionIndex === undefined));
              const isWrong = isPast && !isCorrect && !isSkipped;

              return (
                <button
                  key={rNum}
                  type="button"
                  onClick={onOpenHistory}
                  className={`qa-ribbon-chip ${
                    isCurrent
                      ? 'is-current'
                      : isCorrect
                      ? 'is-correct'
                      : isWrong
                      ? 'is-wrong'
                      : isSkipped
                      ? 'is-skipped'
                      : 'is-upcoming'
                  }`}
                  title={`Câu ${rNum}: ${
                    isCurrent
                      ? 'Đang diễn ra'
                      : isCorrect
                      ? 'Đúng (+điểm)'
                      : isWrong
                      ? 'Sai (0đ)'
                      : isSkipped
                      ? 'Bỏ qua'
                      : 'Chưa làm'
                  } · Bấm để đối soát`}
                >
                  <span>{rNum}</span>
                </button>
              );
            })}
          </div>
        )}
        <progress value={round} max={Math.max(1, total)} aria-label="Tiến độ câu hỏi" style={{ display: 'none' }} />
      </div>

      {/* Cụm Giữa: Liquid Timer Bar (220px md:320px h-2.5) */}
      {props.untimed && !summary ? <span className="qa-phase">Không giới hạn giờ</span> : (
        <div className="qa-hud-center-timer">
          <div className="qa-hud-timer-track" data-urgent={isUrgent}>
            <div className="qa-hud-timer-fill" style={{ width: `${fraction * 100}%` }} />
          </div>
          <CountdownTimer seconds={Math.max(0, remaining)}
            duration={summary ? (phase === 'reveal' ? (config?.revealDurationSec ?? 2) : explainDuration) : duration} />
        </div>
      )}

      {/* Cụm Phải: Action Tools */}
      <div className="qa-hud-actions">
        {examState?.onToggleFlag && (
          <button
            type="button"
            className={`qa-hud-flag-btn ${isFlagged ? 'active' : ''}`}
            onClick={() => examState.onToggleFlag!(examState.currentQuestionIndex)}
            title={isFlagged ? 'Bỏ gắn cờ' : 'Gắn cờ câu này'}
          >
            <Flag size={13} />
            <span>{isFlagged ? 'Đã cờ' : 'Cờ'}</span>
          </button>
        )}

        {examState?.onSkip && (
          <button
            type="button"
            className="qa-hud-skip-btn"
            onClick={examState.onSkip}
            title="Bỏ qua câu hỏi này"
          >
            <SkipForward size={13} />
            <span>Bỏ qua</span>
          </button>
        )}

        {onOpenHistory && (
          <button
            type="button"
            className="qa-progress-history-pill"
            onClick={onOpenHistory}
            title="Mở danh sách câu hỏi đã trả lời"
          >
            <FileCheck size={13} />
            <span>Đối soát ({history?.length ?? 0}/{total})</span>
          </button>
        )}

        <div className="qa-phase" role="status">{label}</div>
      </div>
    </div>
  );
}

function QuestionStage({ props }: { props: QuizArenaProps }) {
  const { question, onAudio } = props;
  const difficulty = question.difficulty == null ? undefined : DIFFICULTY_LABEL[question.difficulty - 1];

  return (
    <div className="qa-question">
      {(question.category || difficulty) && (
        <div className="qa-question-header">
          {question.category && <span className="qa-category-tag">{question.category}</span>}
          {difficulty && <span className="qa-difficulty-tag">{difficulty}</span>}
        </div>
      )}
      <div className="qa-question-copy">
        <h1 className="qa-prompt">{question.prompt}</h1>
        {onAudio && (
          <button type="button" className="qa-audio" onClick={onAudio} title="Nghe phát âm">
            <Volume2 size={16} />
            <span>Phát âm</span>
          </button>
        )}
      </div>
      {question.imageUrl && <img className="qa-question-image" src={question.imageUrl} alt="Hình minh họa câu hỏi" />}
    </div>
  );
}

function AnswerOptions({
  props,
  revealed,
  isPoll,
}: {
  props: QuizArenaProps;
  revealed: boolean;
  isPoll?: boolean;
}) {
  const { mode, question, selected, correctIndex, disabled, paused, submitted, seconds, onAnswer, onText, votes } = props;
  const options = question.options ?? [];
  const live = mode === 'live';

  // Total votes for live poll ratio animation
  const counts = options.map((_, index) => votes?.[LETTERS[index]] ?? 0);
  const totalVotes = counts.reduce((sum, count) => sum + count, 0);
  const highestCount = Math.max(0, ...counts);

  // Locked when disabled, paused, explicitly submitted, revealed or round ended
  const locked = disabled || paused || submitted || revealed || (!props.untimed && seconds <= 0);

  useEffect(() => {
    if (live || locked || !onAnswer || !options.length) return;
    const keydown = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement && event.target.closest('input, textarea, button, a, [contenteditable]'))
      )
        return;
      const key = event.key.toUpperCase();
      const index = LETTERS.indexOf(key);
      const option = index >= 0 ? index : /^[1-4]$/.test(key) ? Number(key) - 1 : -1;
      if (option < 0 || option >= options.length) return;
      event.preventDefault();
      onAnswer(option);
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [live, locked, onAnswer, options.length]);

  if (!options.length) {
    return !live && onText ? (
      <form
        className="qa-text-answer"
        onSubmit={event => {
          event.preventDefault();
          const answer = String(new FormData(event.currentTarget).get('answer') ?? '').trim();
          if (!locked && answer) onText(answer);
        }}
      >
        <input name="answer" aria-label="Câu trả lời" placeholder="Nhập câu trả lời..." disabled={locked} maxLength={256} required />
        <button disabled={locked}>Gửi</button>
      </form>
    ) : null;
  }

  return (
    <div className="qa-options-dock">
      <div className="qa-options" data-long={options.some(value => choice(value).length > 32)}>
        {options.map((value, index) => {
          const letter = LETTERS[index] ?? String(index + 1);
          const isSelected = selected === index;
          const isCorrect = revealed && index === correctIndex;
          const isWrong = revealed && isSelected && !isCorrect;
          const state = isCorrect ? 'correct' : isWrong ? 'wrong' : isSelected ? 'selected' : 'default';

          // Percentage for poll sliding bar
          const optVotes = votes?.[letter] ?? 0;
          const percent = totalVotes > 0 ? (optVotes / totalVotes) * 100 : 0;

          const content = (
            <div className="qa-answer-inner">
              {/* Liquid slide poll bar during Phase 2 (poll) */}
              {isPoll && totalVotes > 0 && (
                <div className="qa-option-poll-track" aria-hidden="true">
                  <div
                    className="qa-option-poll-fill qa-liquid"
                    data-leading={optVotes === highestCount}
                    style={{ transform: `scaleX(${percent / 100})` }}
                  />
                </div>
              )}
              {/* Shimmer sweep light flare when selected */}
              {isSelected && <div className="qa-shimmer-sweep" aria-hidden="true" />}
              <div className="qa-answer-main">
                <span className="qa-letter qa-letter-badge">{letter}</span>
                <span className="qa-answer-text">{choice(value)}</span>
                <div className="qa-answer-badge">
                  {state === 'correct' && (
                    <span className="qa-badge-state qa-badge-correct">
                      <Check size={14} className="stroke-[3]" aria-label="Đáp án đúng" />
                      <span>ĐÚNG</span>
                    </span>
                  )}
                  {state === 'wrong' && (
                    <span className="qa-badge-state qa-badge-wrong">
                      <X size={14} className="stroke-[3]" aria-label="Đáp án sai" />
                      <span>SAI</span>
                    </span>
                  )}
                  {!revealed && isSelected && (
                    <span className="qa-badge-state qa-badge-selected">
                      <CheckCircle2 size={13} />
                      <span>Đã chọn</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          );

          return live ? (
            <div key={index} className="qa-answer qa-specular" data-state={state} data-letter={letter}>
              {content}
            </div>
          ) : (
            <button
              key={index}
              type="button"
              className="qa-answer qa-specular"
              data-state={state} data-letter={letter}
              disabled={locked}
              aria-pressed={isSelected}
              onClick={() => onAnswer?.(index)}
              title={isSelected && !revealed ? 'Bạn có thể chọn đáp án khác trước khi hết giờ' : undefined}
            >
              {content}
            </button>
          );
        })}
      </div>

      {/* Helpful Hint on Reselection */}
      {!revealed && !locked && selected != null && (
        <div className="qa-reselect-notice">
          <Sparkles size={12} className="text-amber-400" />
          <span>Bạn có thể đổi đáp án khi câu hỏi còn mở.</span>
        </div>
      )}
    </div>
  );
}

/**
 * Olympic Podium Top 1 2 3 Leaderboard with Ranks 4+ listed cleanly below
 */
function AnimatedScore({ value, delay = 0, suffix = '', precision = 0 }: { value: number; delay?: number; suffix?: string; precision?: number }) {
  const [display, setDisplay] = useState(delay ? 0 : value);
  const previous = useRef(delay ? 0 : value);
  useEffect(() => {
    const from = previous.current;
    if (from === value || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      previous.current = value;
      setDisplay(value);
      return;
    }

    let frame = 0;
    const startAt = performance.now() + delay;
    const tick = (now: number) => {
      const fraction = Math.max(0, Math.min(1, (now - startAt) / 600));
      const amount = from + (value - from) * (1 - (1 - fraction) ** 3);
      previous.current = amount;
      setDisplay(amount);
      if (fraction < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, delay]);
  const label = (number: number) => format.format(Number(number.toFixed(precision))) + suffix;
  return <span aria-label={label(value)}>{label(display)}</span>;
}

function ScoreWithDelta({ value }: { value: number }) {
  const previous = useRef(value);
  const [change, setChange] = useState<{ amount: number; version: number }>();
  useLayoutEffect(() => {
    const amount = value - previous.current;
    previous.current = value;
    if (amount) setChange(last => ({ amount, version: (last?.version ?? 0) + 1 }));
  }, [value]);
  return (
    <span className="qa-score-value">
      <AnimatedScore value={value} />
      {change && <small key={change.version} className="qa-score-delta" data-negative={change.amount < 0} aria-hidden="true">
        {change.amount > 0 ? '+' : '−'}{format.format(Math.abs(change.amount))}
      </small>}
    </span>
  );
}

const RankingRow = React.memo(function RankingRow({ player, rank, current }: {
  player: QuizArenaPlayer; rank: number; current?: boolean;
}) {
  const previous = useRef(rank);
  const [change, setChange] = useState(0);
  useLayoutEffect(() => {
    const difference = previous.current - rank;
    previous.current = rank;
    if (!difference) return;
    setChange(difference);
    const timer = window.setTimeout(() => setChange(0), 1700);
    return () => window.clearTimeout(timer);
  }, [rank]);
  return (
    <li className="qa-ranking-row qa-specular" data-player={player.userId} data-rank={rank} data-current={current} data-rising={change > 0}>
      <span className="qa-rank" aria-label={`Hạng ${rank}`}>
        {rank}
        {change !== 0 && <small data-up={change > 0} aria-label={`${change > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(change)} hạng`}>
          {change > 0 ? '▲' : '▼'}{Math.abs(change)}
        </small>}
      </span>
      <Avatar name={player.displayName} src={player.avatar} />
      <span className="qa-rank-name">
        <span className="qa-name" title={player.displayName}>{player.displayName}</span>
        {player.username && <small className="qa-player-handle">@{player.username}</small>}
        {current && <small>(Bạn)</small>}
      </span>
      <strong><ScoreWithDelta value={player.score} /></strong>
    </li>
  );
});

function SessionLeaderboard({ rows, live, player, audience, connected }: {
  rows: QuizArenaPlayer[]; live: boolean; player?: QuizArenaPlayer | null; audience?: number | null; connected: boolean;
}) {
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef(new Map<string, number>());
  const animations = useRef(new Map<HTMLElement, Animation>());
  useLayoutEffect(() => {
    const next = new Map<string, number>();
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const active = animations.current;
    list.current?.querySelectorAll<HTMLElement>('[data-player]').forEach(row => {
      const id = row.dataset.player!;
      const top = row.offsetTop;
      const previous = positions.current.get(id);
      next.set(id, top);
      if (previous == null || previous === top || reduceMotion || !row.animate) return;
      const transform = active.has(row) ? getComputedStyle(row).transform : 'none';
      const remaining = transform !== 'none' ? new DOMMatrixReadOnly(transform).m42 : 0;
      active.get(row)?.cancel();
      const distance = previous - top + remaining;
      const animation = row.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
        duration: 450,
        easing: 'cubic-bezier(.22, .85, .28, 1)',
      });
      active.set(row, animation);
      animation.onfinish = () => {
        if (active.get(row) === animation) active.delete(row);
      };
    });
    positions.current = next;
  }, [rows]);
  useEffect(() => () => {
    animations.current.forEach(animation => animation.cancel());
    animations.current.clear();
  }, []);

  return (
    <section className="qa-panel qa-session qa-leaderboard-frame">
      <div className="qa-panel-title">
        <h2>{live ? 'Xếp hạng toàn phiên' : 'Bảng xếp hạng'}</h2>
        <span className="qa-live-count"><i data-connected={connected} />{connected ? 'Live' : 'Ngoại tuyến'} · {format.format(audience ?? rows.length)} người</span>
      </div>
      {!live && <p className="qa-ranking-caption">Top đấu thủ dẫn đầu</p>}
      {!rows.length ? (
        <div className="qa-empty-leaderboard">
          <Trophy size={20} className="text-slate-600 mb-1" />
          <p className="text-xs text-slate-400">Đang chờ người chơi ghi điểm...</p>
        </div>
      ) : (
        <div className="qa-ranking-scroll-container">
          <ol className="qa-ranking" ref={list}>
            {rows.map((row, index) => (
              <RankingRow key={row.userId} player={row} rank={row.rank ?? index + 1} current={row.userId === player?.userId || row.isCurrentUser} />
            ))}
          </ol>
          {rows.length === 1 && (
            <div className="qa-ranking-waiting-more">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
              <span>Đang chờ thêm người tham gia đấu trường...</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const answerToken = /(?<![\p{L}\p{N}_])([ABCD])(?![\p{L}\p{N}_])/giu;

function LiveCommentFeed({ comments, ranking }: { comments: QuizArenaComment[]; ranking: QuizArenaPlayer[] }) {
  const feed = useRef<HTMLUListElement>(null);
  const followLatest = useRef(true);
  const [overflow, setOverflow] = useState(false);
  useLayoutEffect(() => {
    const list = feed.current;
    if (!list) return;
    if (followLatest.current) list.scrollTop = list.scrollHeight;
    setOverflow(list.scrollHeight > list.clientHeight + 1);
  }, [comments]);
  const byId = new Map(ranking.map(player => [player.userId, player]));
  return (
    <>
      <h2>Bình luận TikTok</h2>
      {!comments.length && <p className="qa-empty">Chưa có bình luận nào. Khán giả có thể bình luận A, B, C, D để tham gia!</p>}
      <ul ref={feed} className="qa-feed" data-overflow={overflow} role="log" aria-label="Bình luận TikTok" tabIndex={0}
        onScroll={event => {
          const list = event.currentTarget;
          followLatest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 24;
        }}
      >
        {comments.slice(0, 30).reverse().map(comment => {
          const player = comment.username ? byId.get('tt_' + comment.username.toLowerCase()) : undefined;
          const points = comment.scoreAdded ?? comment.points;
          return (
            <li key={comment.eventId}>
              <Avatar name={comment.displayName} src={comment.avatarUrl} size="sm" />
              <div>
                <div className="qa-comment-meta">
                  <strong>{comment.displayName}</strong>
                  {points !== undefined && points > 0 && (
                    <span className="qa-comment-points" title="Điểm cộng cho phản hồi này">
                      +{points} pts
                    </span>
                  )}
                </div>
                <span>{comment.commentText.split(answerToken).map((part, index) =>
                  index % 2 ? <mark key={index} className="qa-comment-choice">{part}</mark> : part
                )}</span>
              </div>
              <aside>
                {player?.rank && player.rank <= 3 ? <small>#{player.rank}</small> : null}
                {player && <b>{format.format(player.score)} đ</b>}
                {comment.accepted && <Check size={14} aria-label="Đã ghi nhận" />}
              </aside>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function LiveAudiencePoll({ votes, choiceCount, correctIndex }: { votes: Record<string, number>; choiceCount: number; correctIndex?: number }) {
  const letters = LETTERS.slice(0, choiceCount);
  const counts = letters.map(letter => votes[letter] ?? 0);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const highest = Math.max(0, ...counts);

  return (
    <div className="qa-poll-wrap qa-poll-vertical-wrap">
      <div className="flex items-center justify-between pb-1.5 mb-1 border-b border-white/10 text-xs">
        <span className="font-semibold">Biểu đồ bình chọn</span>
        <span className="font-semibold tabular-nums">{total ? `${format.format(total)} lượt` : 'Chưa có lượt trả lời'}</span>
      </div>
      <div className="qa-poll-columns-grid">
        {letters.map((letter, index) => {
          const count = counts[index];
          const ratio = total > 0 ? count / total : 0;
          const percent = Math.round(ratio * 100);
          const isLeading = count > 0 && count === highest;
          return (
            <div key={letter} className="qa-poll-col-card" data-leading={isLeading} data-correct={index === correctIndex}>
              <div className="qa-poll-col-track" aria-hidden="true">
                <div
                  className="qa-poll-col-bar"
                  data-leading={isLeading}
                  style={{
                    height: `${percent}%`,
                  }}
                />
              </div>
              <div className="qa-poll-col-meta">
                <span className="qa-poll-col-pct">{percent}%</span>
                <span className="qa-poll-col-count">{format.format(count)}</span>
                <span className="qa-poll-col-letter">{letter}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RankMedal({ rank }: { rank: number }) {
  const id = React.useId();
  return (
    <svg className="qa-medal" viewBox="0 0 32 32" aria-label={`Huy chương hạng ${rank}`} role="img">
      <defs><linearGradient id={id} x2="100%" y2="100%">
        <stop stopColor="#fff" /><stop offset=".52" stopColor="currentColor" /><stop offset="1" stopColor="#736353" />
      </linearGradient></defs>
      <circle cx="16" cy="16" r="14.5" fill={`url(#${id})`} stroke="currentColor" />
      <circle cx="16" cy="16" r="11.5" fill="none" stroke="#161923" strokeOpacity=".26" />
      <text x="16" y="20.5" textAnchor="middle" fill="#151822" fontSize="13" fontWeight="800">{rank}</text>
    </svg>
  );
}

function QuestionRewardLeaderboard({ rewards }: { rewards: QuizArenaReward[] }) {
  const tiers = [2, 1, 3];
  const podium = tiers.map(rank => rewards.find(reward => reward.rank === rank));
  return (
    <section className="qa-rewards" aria-label="Top 3 người chơi dẫn đầu câu hỏi này">
      <h3>Top 3 đúng nhanh nhất câu này</h3>
      {!podium.some(Boolean) && <p className="qa-empty">Chưa có người nhận điểm.</p>}
      {podium.some(Boolean) && (
        <ol className="qa-podium-stage">
          {podium.map((reward, index) => {
            const rank = tiers[index];
            return (
              <li key={rank} className="qa-podium-column" data-rank={rank} data-empty={!reward}>
                {reward && <>
                  <div className="qa-podium-avatar-wrap">
                    <Avatar name={reward.displayName} src={reward.avatarUrl} size={rank === 1 ? 'lg' : 'md'} />
                    <RankMedal rank={rank} />
                  </div>
                  <span className="qa-name" title={reward.displayName}>{reward.displayName}</span>
                  <strong className="qa-podium-points">+<AnimatedScore value={reward.points} delay={(3 - rank) * 100 + 1} /></strong>
                  {reward.responseTimeMs != null && <small>{(reward.responseTimeMs / 1000).toFixed(1)}s</small>}
                </>}
                <div className="qa-podium-pedestal qa-specular">
                  <b>{rank}</b>
                  {reward && rank === 1 && <small>Hạng nhất</small>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function AnswerExplanation({ props }: { props: QuizArenaProps }) {
  const answer = props.correctIndex == null ? props.correctAnswer : props.question.options?.[props.correctIndex] ?? props.correctAnswer;
  return (
    <>
      <h2><BookOpen size={16} /> Giải thích đáp án</h2>
      {answer && (
        <div className="qa-correct-wrap">
          <span className="qa-correct-badge">ĐÁP ÁN ĐÚNG</span>
          <p className="qa-correct">{props.correctIndex != null && LETTERS[props.correctIndex] + '. '}{choice(answer)}</p>
        </div>
      )}
      {props.explanation && <p className="qa-explanation">{props.explanation}</p>}
    </>
  );
}

function PersonalScoreCard({ props, revealed }: { props: QuizArenaProps; revealed: boolean }) {
  const status = revealed
    ? props.skipped
      ? 'Đã bỏ qua'
      : props.evaluation
      ? props.evaluation.isCorrect
        ? 'Chính xác!'
        : 'Chưa chính xác'
      : 'Hết thời gian'
    : props.submitted
    ? 'Đã khóa câu trả lời'
    : props.selected != null
    ? 'Đã chọn đáp án'
    : props.seconds <= 0
    ? 'Hết thời gian'
    : 'Chưa trả lời';

  return (
    <section className="qa-panel qa-personal qa-specular">
      <h2>Điểm cá nhân</h2>
      {props.onLogin ? (
        <button className="qa-login qa-specular" onClick={props.onLogin}>Đăng nhập để thi đấu</button>
      ) : (
        <div className="qa-score-grid">
          <div className="qa-player-identity" data-rank={props.player?.rank}>
            <Avatar name={props.player?.displayName ?? 'Bạn'} src={props.player?.avatar} />
            <span className="qa-name" title={props.player?.displayName}>{props.player?.displayName ?? 'Bạn'}</span>
            {props.player?.rank != null && <small aria-label={`Hạng ${props.player.rank}`}>#{String(props.player.rank).padStart(2, '0')}</small>}
          </div>
          <strong className="qa-personal-total"><ScoreWithDelta value={props.player?.score ?? 0} /> <small>pts</small></strong>
          <span className="qa-streak" data-warm={(props.player?.streak ?? 0) >= 3} aria-label={`Chuỗi đúng ${props.player?.streak ?? 0} câu`}>
            <Zap size={16} strokeWidth={1.75} aria-hidden="true" /> ×{props.player?.streak ?? 0}
          </span>
        </div>
      )}
      {!props.onLogin && <p role="status">{status}</p>}
    </section>
  );
}

function EarlySubmitModal({
  isOpen,
  onClose,
  onConfirm,
  answeredCount,
  totalQuestions,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  answeredCount: number;
  totalQuestions: number;
}) {
  if (!isOpen) return null;
  const remaining = Math.max(0, totalQuestions - answeredCount);

  return (
    <div className="qa-modal-overlay animate-fade-in" onClick={onClose} role="dialog" aria-modal="true" aria-label="Xác nhận nộp bài">
      <div className="qa-submit-modal" onClick={e => e.stopPropagation()}>
        <div className="qa-submit-modal-header">
          <div className="qa-submit-modal-icon">
            <FileCheck size={26} className="text-emerald-400" />
          </div>
          <h3>Xác nhận nộp bài thi</h3>
          <p>Bạn đã hoàn thành <strong>{answeredCount}/{totalQuestions}</strong> câu hỏi.</p>
        </div>

        {remaining > 0 && (
          <div className="qa-submit-warning">
            <AlertCircle size={16} className="text-amber-400 shrink-0" />
            <span>Vẫn còn <strong>{remaining} câu chưa trả lời</strong>. Bạn có chắc chắn muốn nộp bài sớm không?</span>
          </div>
        )}

        <div className="qa-submit-modal-actions">
          <button type="button" className="qa-modal-btn-cancel" onClick={onClose}>
            Tiếp tục làm bài
          </button>
          <button
            type="button"
            className="qa-modal-btn-confirm"
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            Nộp bài ngay
          </button>
        </div>
      </div>
    </div>
  );
}

function QuestionMatrixPanel({
  round,
  total,
  elapsed,
  seconds,
  resultSeconds,
  history,
  onOpenHistory,
  examState,
}: {
  round: number;
  total: number;
  elapsed: number;
  seconds: number;
  resultSeconds?: number | null;
  history?: QuizArenaHistoryItem[];
  onOpenHistory?: () => void;
  examState?: QuizExamState;
}) {
  const questionsList = Array.from({ length: total }, (_, i) => i + 1);
  const remainingTime = resultSeconds != null ? resultSeconds : seconds;

  return (
    <section className="qa-panel qa-matrix-panel" aria-label="Ma trận câu hỏi">
      <div className="qa-matrix-header">
        <div className="qa-matrix-title">
          <Grid size={15} className="text-amber-400" />
          <span>Ma trận câu hỏi</span>
        </div>
        <span className="qa-matrix-round-badge">
          Câu <strong>{String(round).padStart(2, '0')}</strong>/{String(total).padStart(2, '0')}
        </span>
      </div>

      {/* Realtime Timers Bar: Thời gian đang chạy (elapsed) + Thời gian còn lại (remaining) */}
      <div className="qa-matrix-timers">
        <div className="qa-matrix-timer-item" title="Thời gian đang chạy toàn trận">
          <Clock size={12} className="text-sky-400" />
          <span className="qa-timer-label">Đang chạy:</span>
          <span className="qa-timer-val">{time(elapsed)}</span>
        </div>
        <div className={`qa-matrix-timer-item ${remainingTime <= 5 ? 'urgent' : ''}`} title="Thời gian còn lại của câu">
          <Zap size={12} className={remainingTime <= 5 ? 'text-rose-400 animate-pulse' : 'text-amber-400'} />
          <span className="qa-timer-label">Còn lại:</span>
          <span className="qa-timer-val">{Math.max(0, remainingTime)}s</span>
        </div>
      </div>

      {/* 5-Column Question Grid, stacking from top to bottom */}
      <div className="qa-matrix-grid" role="grid" aria-label="Danh sách câu hỏi 5 cột">
        {questionsList.map(rNum => {
          const item = history?.find(h => h.round === rNum);
          const isCurrent = rNum === round;
          const isPast = rNum < round;
          const isExamAnswered = examState?.answers?.[rNum - 1] !== undefined;
          const isFlagged = Boolean(examState?.flagged?.[rNum - 1]);
          const isCorrect = item?.isCorrect;
          const isSkipped = item?.skipped || (isPast && (item?.selectedOptionIndex === null || item?.selectedOptionIndex === undefined));
          const isWrong = isPast && !isCorrect && !isSkipped;

          const stateClass = isCurrent
            ? 'is-current'
            : isFlagged
            ? 'is-flagged'
            : isCorrect
            ? 'is-correct'
            : isWrong
            ? 'is-wrong'
            : isSkipped
            ? 'is-skipped'
            : isExamAnswered
            ? 'is-answered'
            : isPast
            ? 'is-past'
            : 'is-upcoming';

          return (
            <button
              key={rNum}
              type="button"
              className={`qa-matrix-chip ${stateClass}`}
              onClick={() => {
                if (examState?.onSelectQuestion) {
                  examState.onSelectQuestion(rNum - 1);
                } else if (onOpenHistory) {
                  onOpenHistory();
                }
              }}
              title={`Câu ${rNum}: ${
                isCurrent
                  ? 'Đang diễn ra'
                  : isCorrect
                  ? 'Đúng'
                  : isWrong
                  ? 'Sai'
                  : isSkipped
                  ? 'Bỏ qua'
                  : 'Chưa làm'
              }`}
            >
              <span>{rNum}</span>
              {isFlagged && <Flag size={8} className="qa-chip-flag" />}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="qa-matrix-legend">
        <span className="qa-legend-dot current">Hiện tại</span>
        <span className="qa-legend-dot correct">Đúng</span>
        <span className="qa-legend-dot wrong">Sai</span>
        <span className="qa-legend-dot upcoming">Chưa làm</span>
      </div>
    </section>
  );
}

function ExamQuestionPalette({
  examState,
}: {
  examState: QuizExamState;
}) {
  const { currentQuestionIndex, totalQuestions, answers = {}, flagged = {}, onSelectQuestion, examTimeRemaining, onSubmitExam } = examState;
  const questionsList = Array.from({ length: totalQuestions }, (_, i) => i);
  const answeredCount = Object.keys(answers).length;

  return (
    <section className="qa-panel qa-exam-palette" aria-label="Danh sách câu hỏi làm bài">
      <div className="qa-activity-top">
        <span className="qa-exam-palette-title">
          <Grid size={15} className="text-amber-400" />
          <span>Danh sách câu hỏi</span>
        </span>
        <div className="qa-exam-palette-meta">
          {examTimeRemaining != null && (
            <span className="qa-exam-time-pill">
              <Clock size={12} />
              <span>{time(examTimeRemaining)}</span>
            </span>
          )}
          <span className="qa-exam-palette-count">
            {answeredCount}/{totalQuestions} câu
          </span>
        </div>
      </div>

      <div className="qa-exam-grid">
        {questionsList.map(idx => {
          const isCurrent = idx === currentQuestionIndex;
          const isAnswered = answers[idx] !== undefined;
          const isFlagged = Boolean(flagged[idx]);
          return (
            <button
              key={idx}
              type="button"
              className={`qa-exam-chip ${isCurrent ? 'active' : ''} ${isAnswered ? 'answered' : ''} ${isFlagged ? 'flagged' : ''}`}
              onClick={() => onSelectQuestion?.(idx)}
              title={`Câu ${idx + 1}${isAnswered ? ' (Đã làm)' : ''}${isFlagged ? ' (Đã gắn cờ)' : ''}`}
            >
              <span>{idx + 1}</span>
              {isFlagged && <Flag size={9} className="qa-exam-flag-icon" />}
            </button>
          );
        })}
      </div>

      {/* 5-State Legend Row */}
      <div className="qa-exam-legend" aria-label="Chú thích màu">
        <span className="qa-legend-item"><i className="qa-dot qa-dot-current" />Đang chọn</span>
        <span className="qa-legend-item"><i className="qa-dot qa-dot-answered" />Đã làm</span>
        <span className="qa-legend-item"><i className="qa-dot qa-dot-unanswered" />Chưa làm</span>
        <span className="qa-legend-item"><i className="qa-dot qa-dot-flagged" />Đã gắn cờ</span>
      </div>

      {/* Palette Footer Early Submit */}
      {onSubmitExam && (
        <div className="qa-exam-palette-footer">
          <button
            type="button"
            className="qa-exam-btn-submit-palette"
            onClick={onSubmitExam}
          >
            <FileCheck size={15} />
            <span>Nộp bài thi</span>
          </button>
        </div>
      )}
    </section>
  );
}

function ExamNavigationDock({
  examState,
}: {
  examState: QuizExamState;
}) {
  const {
    currentQuestionIndex,
    totalQuestions,
    flagged = {},
    onPrev,
    onNext,
    onToggleFlag,
    onSkip,
    onSubmitExam,
  } = examState;
  const isFlagged = Boolean(flagged[currentQuestionIndex]);
  const hasPrev = currentQuestionIndex > 0;
  const hasNext = currentQuestionIndex < totalQuestions - 1;

  return (
    <div className="qa-exam-nav-dock">
      <div className="qa-exam-nav-left">
        <button
          type="button"
          className="qa-exam-btn"
          disabled={!hasPrev}
          onClick={onPrev}
          title="Về câu hỏi trước"
        >
          <ChevronLeft size={16} />
          <span>Câu trước</span>
        </button>
        <button
          type="button"
          className={`qa-exam-btn ${isFlagged ? 'qa-exam-btn-flagged' : ''}`}
          onClick={() => onToggleFlag?.(currentQuestionIndex)}
          title={isFlagged ? 'Bỏ gắn cờ câu này' : 'Gắn cờ để xem lại sau'}
        >
          <Flag size={15} />
          <span>{isFlagged ? 'Đã cờ' : 'Gắn cờ'}</span>
        </button>
        {onSkip && (
          <button
            type="button"
            className="qa-exam-btn"
            onClick={onSkip}
            title="Bỏ qua câu này"
          >
            <SkipForward size={15} />
            <span>Bỏ qua</span>
          </button>
        )}
      </div>

      <div className="qa-exam-nav-right">
        {hasNext ? (
          <button
            type="button"
            className="qa-exam-btn qa-exam-btn-primary"
            onClick={onNext}
            title="Sang câu hỏi tiếp theo"
          >
            <span>Câu tiếp</span>
            <ChevronRight size={16} />
          </button>
        ) : null}
        {onSubmitExam && (
          <button
            type="button"
            className="qa-exam-btn qa-exam-btn-submit"
            onClick={onSubmitExam}
            title="Nộp bài thi ngay bây giờ"
          >
            <FileCheck size={16} />
            <span>Nộp bài trước</span>
          </button>
        )}
      </div>
    </div>
  );
}

function QuizQuestionHistoryModal({
  isOpen,
  onClose,
  history,
  total,
  currentRound,
}: {
  isOpen: boolean;
  onClose: () => void;
  history: QuizArenaHistoryItem[];
  total: number;
  currentRound: number;
}) {
  const [filter, setFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all');
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (isOpen) closeButton.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const correctCount = history.filter((h) => h.isCorrect).length;
  const skippedCount = history.filter((h) => h.skipped || h.selectedOptionIndex === null).length;
  const wrongCount = history.filter((h) => !h.isCorrect && !h.skipped && h.selectedOptionIndex !== null).length;
  const accuracy = history.length > 0 ? Math.round((correctCount / history.length) * 100) : 0;
  const earnedScore = history.reduce((sum, item) => sum + (item.scoreEarned ?? 0), 0);
  const partGroups = Array.from(new Set(history.map((item) => item.part ?? 'Câu hỏi'))).map((part) => ({ part, items: history.filter((item) => (item.part ?? 'Câu hỏi') === part) }));
  const recordedRounds = new Set(history.map((item) => item.round));
  const unrecordedRounds = Array.from({ length: total }, (_, index) => index + 1).filter((round) => !recordedRounds.has(round));
  if (unrecordedRounds.length && !partGroups.some((group) => group.part === 'Câu hỏi')) partGroups.push({ part: 'Câu hỏi', items: [] });

  const filtered = history.filter((item) => {
    if (filter === 'correct') return item.isCorrect;
    if (filter === 'wrong') return !item.isCorrect && !item.skipped && item.selectedOptionIndex !== null;
    if (filter === 'skipped') return item.skipped || item.selectedOptionIndex === null;
    return true;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách câu đã trả lời"
      className="qa-modal-overlay animate-fade-in"
      onClick={onClose}
    >
      <div className="qa-history-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qa-history-modal-header">
          <div className="qa-history-modal-title">
            <Award className="qa-history-modal-icon" size={20} />
            <div>
              <h3>Danh Sách Câu Hỏi Đã Trả Lời</h3>
              <p>Đối soát đáp án và tỉ lệ chính xác đấu trường ({history.length}/{total} câu)</p>
            </div>
          </div>
          <button ref={closeButton} type="button" className="qa-history-close-btn" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </div>

        <section className="qa-review-map" aria-label="Bản đồ câu hỏi">
          <h4>Question map <span>{history.length} câu có kết quả</span></h4>
          {partGroups.map((group) => <div className="qa-review-part" key={String(group.part)}>
          <h5>{typeof group.part === 'number' ? `PART ${group.part}` : String(group.part)}</h5>
          <div className="qa-review-map-grid">
            {group.items.map((item) => {
              const state = item.isCorrect ? 'correct' : item.skipped || item.selectedOptionIndex == null ? 'unanswered' : 'wrong';
              return <button key={item.round} type="button" data-state={state} onClick={() => document.getElementById(`qa-review-${item.round}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} aria-label={`Đi tới câu ${item.round}`}>{String(item.round).padStart(2, '0')}</button>;
            })}
            {String(group.part) === 'Câu hỏi' && unrecordedRounds.map((round) => <button key={`unrecorded-${round}`} type="button" data-state="unanswered" aria-label={`Câu ${round}: chưa có dữ liệu trả lời`} disabled>{String(round).padStart(2, '0')}</button>)}
          </div>
          </div>)}
          <div className="qa-review-map-legend"><span>Đúng</span><span>Sai</span><span>Chưa trả lời</span></div>
        </section>

        {/* Metrics Grid */}
        <div className="qa-history-metrics">
          <div className="qa-history-metric">
            <span>ĐÃ LÀM</span>
            <strong>{history.length} / {total}</strong>
          </div>
          <div className="qa-history-metric qa-metric-correct">
            <span>ĐÚNG</span>
            <strong>{correctCount}</strong>
          </div>
          <div className="qa-history-metric qa-metric-wrong">
            <span>SAI</span>
            <strong>{wrongCount}</strong>
          </div>
          <div className="qa-history-metric qa-metric-acc">
            <span>TỈ LỆ CHÍNH XÁC</span>
            <strong>{accuracy}%</strong>
          </div>
          <div className="qa-history-metric qa-metric-score"><span>ĐIỂM ĐÃ GHI</span><strong>{format.format(earnedScore)}</strong></div>
        </div>

        {/* Filter Pills */}
        <div className="qa-history-filters">
          <button
            type="button"
            className={`qa-filter-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Tất cả ({history.length})
          </button>
          <button
            type="button"
            className={`qa-filter-pill qa-filter-correct ${filter === 'correct' ? 'active' : ''}`}
            onClick={() => setFilter('correct')}
          >
            Đúng ({correctCount})
          </button>
          <button
            type="button"
            className={`qa-filter-pill qa-filter-wrong ${filter === 'wrong' ? 'active' : ''}`}
            onClick={() => setFilter('wrong')}
          >
            Sai ({wrongCount})
          </button>
          <button
            type="button"
            className={`qa-filter-pill ${filter === 'skipped' ? 'active' : ''}`}
            onClick={() => setFilter('skipped')}
          >
            Bỏ qua ({skippedCount})
          </button>
        </div>

        {/* Scrollable List */}
        <div className="qa-history-list">
          {filtered.length === 0 ? (
            <div className="qa-history-empty">
              <FileCheck size={32} />
              <p>Chưa có câu hỏi nào trong mục này</p>
            </div>
          ) : (
            filtered.map((item) => {
              const isCorrect = item.isCorrect;
              const isSkipped = item.skipped || item.selectedOptionIndex === null;
              const hasAnswered = item.selectedOptionIndex !== undefined && item.selectedOptionIndex !== null;
              const selectedOptText = hasAnswered && item.options ? item.options[item.selectedOptionIndex!] : item.selectedText;
              const correctOptText = item.correctOptionIndex !== undefined && item.options
                ? item.options[item.correctOptionIndex]
                : item.correctAnswer;

              return (
                <div
                  key={item.round}
                  id={`qa-review-${item.round}`}
                  className={`qa-history-card ${
                    isCorrect
                      ? 'qa-card-correct'
                      : !isSkipped && hasAnswered
                      ? 'qa-card-wrong'
                      : 'qa-card-skipped'
                  }`}
                >
                  <div className="qa-card-top">
                    <div className="qa-card-round-badge">
                      <span>Câu {item.round}</span>
                      {item.round === currentRound && <span className="qa-live-tag">Đang diễn ra</span>}
                    </div>

                    <div className="qa-card-status">
                      {isCorrect ? (
                        <span className="qa-status-pill qa-status-correct">
                          <CheckCircle2 size={13} />
                          <span>ĐÚNG</span>
                          {item.scoreEarned ? <strong>+{item.scoreEarned}đ</strong> : null}
                        </span>
                      ) : !isSkipped && hasAnswered ? (
                        <span className="qa-status-pill qa-status-wrong">
                          <XCircle size={13} />
                          <span>SAI</span>
                        </span>
                      ) : (
                        <span className="qa-status-pill qa-status-skipped">
                          <HelpCircle size={13} />
                          <span>BỎ QUA / CHƯA CHỌN</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="qa-card-prompt">{item.prompt}</p>

                  <div className="qa-card-answers">
                    {hasAnswered ? (
                      <div className={`qa-card-ans-row ${isCorrect ? 'is-correct' : 'is-wrong'}`}>
                        <span className="qa-ans-label">Bạn chọn:</span>
                        <span className="qa-ans-val">
                          <strong>{item.selectedOptionIndex !== null && item.selectedOptionIndex !== undefined ? LETTERS[item.selectedOptionIndex] + '. ' : ''}</strong>
                          {choice(selectedOptText || '')}
                        </span>
                      </div>
                    ) : (
                      <div className="qa-card-ans-row is-skipped">
                        <span className="qa-ans-label">Bạn chọn:</span>
                        <span className="qa-ans-val italic">Chưa chọn đáp án / Bỏ qua</span>
                      </div>
                    )}

                    {correctOptText && (
                      <div className="qa-card-ans-row is-right">
                        <span className="qa-ans-label">Đáp án đúng:</span>
                        <span className="qa-ans-val font-semibold text-emerald-400">
                          <strong>{item.correctOptionIndex !== undefined ? LETTERS[item.correctOptionIndex] + '. ' : ''}</strong>
                          {choice(correctOptText)}
                        </span>
                      </div>
                    )}
                  </div>

                  {item.explanation && (
                    <div className="qa-card-explanation">
                      <strong>Giải thích:</strong> {item.explanation}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function QuizArena(props: QuizArenaProps) {
  const live = props.mode === 'live';
  const revealed = props.resultSeconds != null;
  const phase: Phase = (live ? props.livePhase : undefined) ?? (props.resultSeconds != null
    ? (props.resultSeconds > (props.config?.explainDurationSec ?? 5) ? 'reveal' : 'explain')
    : 'answer');

  const collectingComments = live && phase === 'answer' && !props.paused && props.seconds > 0;
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [internalHistory, setInternalHistory] = useState<QuizArenaHistoryItem[]>([]);

  useEffect(() => {
    if (!props.round) return;
    setInternalHistory((prev) => {
      const existingIdx = prev.findIndex((i) => i.round === props.round);
      const isAnsCorrect = props.evaluation?.isCorrect;
      const score = props.evaluation?.score;
      const item: QuizArenaHistoryItem = {
        round: props.round,
        part: props.question.part,
        questionId: props.question.id,
        prompt: props.question.prompt,
        options: props.question.options,
        selectedOptionIndex: props.selected,
        correctOptionIndex: props.correctIndex,
        correctAnswer: props.correctAnswer,
        isCorrect: isAnsCorrect,
        scoreEarned: score,
        explanation: props.explanation,
        skipped: props.skipped,
      };
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = { ...next[existingIdx], ...item };
        return next;
      }
      return [...prev, item];
    });
  }, [
    props.round,
    props.question,
    props.selected,
    props.correctIndex,
    props.correctAnswer,
    props.evaluation,
    props.explanation,
    props.skipped,
  ]);

  const activeHistory = props.history && props.history.length > 0 ? props.history : internalHistory;

  // Question Matrix & Ribbon ONLY enabled for Normal Room / Exam Mode
  const isNormalRoomOrExam = Boolean(
    props.config?.gameplayFormat === 'EXAM' ||
    props.config?.hasQuestionPalette === true ||
    props.config?.hasQuestionMatrix === true ||
    props.config?.isCustomRoom === true
  );

  // Theme is strictly governed by the room host / room configuration (No client override)
  const theme: ArenaTheme = props.theme || 'midnight-indigo';

  return (
    <div
      className="quiz-arena qa-match"
      data-mode={props.mode}
      data-phase={phase}
      data-revealed={revealed}
      data-theme={theme}
    >
      <QuizHeader
        {...props}
        history={activeHistory}
        total={props.total}
        onOpenHistory={() => setIsHistoryModalOpen(true)}
      />
      <main className="qa-layout" data-mode={props.mode}>
        {/* ======================================================== */}
        {/* LEFT STAGE: QUESTION & ANSWER / EXAM STAGE                */}
        {/* ======================================================== */}
        <section className="qa-stage" aria-label="Câu hỏi và đáp án">
          <QuizProgress
            props={props}
            phase={phase}
            history={activeHistory}
            onOpenHistory={() => setIsHistoryModalOpen(true)}
          />
          <QuestionStage key={`q-stage-${props.question.id}`} props={props} />

          {/* Phase 4: 4 đáp án được biến đổi mượt sang phần giải thích */}
          {((live && revealed) || phase === 'explain') && (props.correctAnswer || props.correctIndex != null) ? (
            <div className="qa-explanation-replacement animate-fade-in">
              <AnswerExplanation props={props} />
            </div>
          ) : (
            <AnswerOptions
              key={`q-opts-${props.question.id}`}
              props={props}
              revealed={revealed}
              isPoll={false}
            />
          )}

          {!live && props.submitted && !revealed && !props.player && !props.onLogin && (
            <p className="qa-locked-notice" role="status">Đã khóa câu trả lời</p>
          )}
          {collectingComments && (
            <p className="qa-hint">
              <Radio size={15} />
              {props.paused
                ? 'Phiên đấu đang tạm dừng'
                : props.question.options?.length
                ? 'Bình luận A, B, C hoặc D để ghi danh'
                : 'Bình luận câu trả lời để ghi danh'}
            </p>
          )}

          {/* Controls làm bài cho Đề thi (Exam Mode) */}
          {props.examState && (
            <ExamNavigationDock
              examState={props.examState}
            />
          )}
        </section>

        {/* ======================================================== */}
        {/* RIGHT RAIL: STRUCTURED BY MODE (BATTLE VS LIVE)          */}
        {/* ======================================================== */}
        {!live ? (
          <aside className="qa-rail qa-rail-battle" aria-label="Diễn biến trận đấu">
            {/* 1. THÔNG TIN NGƯỜI ĐẤU (PERSONAL SCORE CARD) */}
            {(props.player || props.onLogin) && props.config?.showMyScore !== false && (
              <PersonalScoreCard key={props.player?.userId ?? 'guest'} props={props} revealed={revealed} />
            )}

            {/* 2. MA TRẬN CÂU HỎI 5 CỘT: CHỈ HIỂN THỊ KHI ĐẤU PHÒNG THƯỜNG / ĐỀ THI */}
            {isNormalRoomOrExam && (
              props.examState && (props.config?.hasQuestionPalette !== false) ? (
                <ExamQuestionPalette
                  examState={props.examState}
                />
              ) : (
                <QuestionMatrixPanel
                  round={props.round}
                  total={props.total}
                  elapsed={props.elapsed}
                  seconds={props.seconds}
                  resultSeconds={props.resultSeconds}
                  history={activeHistory}
                  onOpenHistory={() => setIsHistoryModalOpen(true)}
                  examState={props.examState}
                />
              )
            )}

            {/* Top 3 đúng nhanh nhất nếu có rewards */}
            {phase === 'explain' && Boolean(props.rewards?.length) && (
              <section className="qa-panel qa-activity">
                <QuestionRewardLeaderboard key={props.question.id} rewards={props.rewards ?? []} />
              </section>
            )}

            {/* 3. BẢNG XẾP HẠNG ĐẤU TRƯỜNG */}
            {props.config?.showLeaderboard !== false && (
              <SessionLeaderboard
                rows={props.ranking}
                live={false}
                player={props.player}
                audience={props.audience}
                connected={props.connected}
              />
            )}

            {props.config?.showLeaderboard === false && props.config?.showParticipants !== false && Boolean(props.participants?.length) && (
              <section className="qa-panel qa-roster" aria-label="Người chơi">
                <h2>Người chơi</h2>
                <ul>{props.participants?.map(player => <li key={player.userId}>
                  <Avatar name={player.displayName} src={player.avatar} size="sm" />
                  <span>{player.displayName}</span>
                </li>)}</ul>
              </section>
            )}
            {/* 4. QUESTION NAVIGATOR / QUESTION MAP (4 COLUMNS PER PART) */}
            <section className="qa-panel qa-battle-qmap-panel p-3">
              <div className="qa-panel-title mb-2 pb-1.5 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-sm font-semibold">Bản đồ câu hỏi</h2>
                <span className="text-[11px] font-mono font-bold text-slate-400">Câu {props.round}/{props.total}</span>
              </div>
              <BattleQuestionMap
                totalRounds={props.total}
                currentRound={props.round}
                history={activeHistory}
                compact
              />
            </section>
          </aside>
        ) : (
          <aside className="qa-rail qa-rail-live" aria-label="Diễn biến Live">
            {/* 1. TOP BROADCAST EVENT: POLL RATIO HOẶC TOP 3 ĐÚNG NHANH NHẤT */}
            {phase === 'poll' && Boolean(props.question.options?.length) && (
              <section className="qa-panel qa-activity" aria-label="Tỉ lệ lựa chọn">
                <h2 className="qa-poll-heading">Tỉ lệ lựa chọn</h2>
                <LiveAudiencePoll votes={props.votes ?? {}} choiceCount={props.question.options?.length ?? 0} correctIndex={props.correctIndex} />
              </section>
            )}
            {phase === 'reveal' && props.config?.showTopScorers !== false && (
              <section className="qa-panel qa-activity">
                <QuestionRewardLeaderboard key={props.question.id} rewards={props.rewards ?? []} />
              </section>
            )}

            {/* 2. LUỒNG BÌNH LUẬN TIKTOK REALTIME */}
            {collectingComments && props.config?.showComments !== false && (
              <section className="qa-panel qa-activity qa-live-comments-panel" aria-label="Bình luận TikTok">
                <LiveCommentFeed comments={props.comments ?? []} ranking={props.ranking} />
              </section>
            )}

            {/* 3. BẢNG XẾP HẠNG TOÀN PHIÊN LIVE */}
            {(phase === 'ranking' || phase === 'answer') && props.config?.showLeaderboard !== false && (
              <SessionLeaderboard
                rows={props.ranking.slice(0, 10)}
                live={true}
                player={undefined}
                audience={props.ranking.length}
                connected={props.connected}
              />
            )}
          </aside>
        )}
      </main>

      {/* Interactive Answered Questions History Modal */}
      <QuizQuestionHistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        history={activeHistory}
        total={props.total}
        currentRound={props.round}
      />

      {/* Early Submit Confirmation Modal for Exam mode */}
      {props.examState && (
        <EarlySubmitModal
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          onConfirm={() => props.examState?.onSubmitExam?.()}
          answeredCount={Object.keys(props.examState.answers ?? {}).length}
          totalQuestions={props.examState.totalQuestions}
        />
      )}
    </div>
  );
}

function AwardsGallery({ ranking, fastest }: {
  ranking: QuizArenaPlayer[];
  fastest?: { displayName: string; responseTimeMs: number };
}) {
  const mostCorrect = ranking.reduce<QuizArenaPlayer | undefined>((best, player) =>
    (player.correctCount ?? 0) > (best?.correctCount ?? 0) ? player : best, undefined);
  const pointLeader = ranking.reduce<QuizArenaPlayer | undefined>((best, player) =>
    player.score > (best?.score ?? 0) ? player : best, undefined);
  const awards = [
    fastest && {
      title: 'Phản xạ nhanh nhất',
      name: fastest.displayName,
      value: `${format.format(fastest.responseTimeMs)} ms`,
      avatar: ranking.find(player => player.displayName === fastest.displayName)?.avatar,
    },
    mostCorrect && {
      title: 'Trả lời đúng nhiều nhất',
      name: mostCorrect.displayName,
      value: `${format.format(mostCorrect.correctCount ?? 0)} câu đúng`,
      avatar: mostCorrect.avatar,
    },
    pointLeader && {
      title: 'Thợ săn điểm',
      name: pointLeader.displayName,
      value: `${format.format(pointLeader.score)} điểm`,
      avatar: pointLeader.avatar,
    },
  ];
  if (!awards.some(Boolean)) return null;

  return (
    <section className="qa-ceremony-awards" aria-label="Giải thưởng">
      {awards.map(award => award && (
        <div className="qa-ceremony-award" key={award.title}>
          <Avatar name={award.name} src={award.avatar} size="sm" />
          <div><span>{award.title}</span><strong className="qa-name" title={award.name}>{award.name}</strong></div>
          <b>{award.value}</b>
        </div>
      ))}
    </section>
  );
}

export function QuizResultScreen({
  mode,
  title,
  ranking,
  total,
  elapsed,
  fastest,
  participants,
  history = [],
  onLeave,
  onNext,
  playerReview,
  totalValidComments,
  totalCorrectAnswers,
}: {
  mode: QuizArenaProps['mode'];
  title: string;
  ranking: QuizArenaPlayer[];
  total: number;
  elapsed: number;
  fastest?: { displayName: string; responseTimeMs: number };
  participants?: number;
  history?: QuizArenaHistoryItem[];
  onLeave: () => void;
  onNext?: () => void;
  playerReview?: QuizPlayerReview;
  totalValidComments?: number;
  totalCorrectAnswers?: number;
}) {
  const leaders = ranking;
  const remaining = leaders.filter((row, index) => (row.rank ?? index + 1) > 3);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reconOpen, setReconOpen] = useState(false);
  const reviewButton = useRef<HTMLButtonElement>(null);
  const podium = [2, 1, 3].map(rank => leaders.find((row, index) => (row.rank ?? index + 1) === rank));
  const hasLeaders = leaders.length > 0;
  const [sound, setSound] = useState(false);
  const [replay, setReplay] = useState(0);

  const displayRemaining = remaining.slice(0, 7);

  const toggleSound = () => {
    if (sound) stopCeremonyAudio();
    else enableCeremonyAudio();
    setSound(!sound);
    if (!sound) setReplay(value => value + 1);
  };

  useEffect(() => {
    if (!sound || !hasLeaders) return;
    const cues = [
      window.setTimeout(() => playCeremonyAudio('trophy', .32), 300),
      window.setTimeout(() => playCeremonyAudio('fanfare', .33), 1050),
      window.setTimeout(() => playCeremonyAudio('crowd', .34), 1450),
      window.setTimeout(() => playCeremonyAudio('applause', .26), 1800),
    ];
    return () => cues.forEach(id => window.clearTimeout(id));
  }, [sound, replay, hasLeaders]);

  useEffect(() => {
    if (!sound || !hasLeaders) return;
    const interval = window.setInterval(() => playCeremonyAudio('firework', .24), 2800);
    return () => window.clearInterval(interval);
  }, [sound, hasLeaders]);

  return (
    <div className="quiz-arena qa-ceremony" data-mode={mode}>
      {mode === 'live' && hasLeaders && <FireworksLayer active durationSec={Number.POSITIVE_INFINITY} />}
      <header className="qa-header">
        <div className="qa-brand"><VocabFlowLogo size="sm" alt="" /><span>VocabFlow AI</span></div>
        <div className="qa-room"><span title={title}>{title}</span></div>
        <div className="qa-header-meta">
          <button type="button" onClick={toggleSound} aria-label="Âm thanh lễ vinh danh" aria-pressed={sound} title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}>
            {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button type="button" onClick={onLeave} aria-label="Rời phòng" title="Rời phòng"><LogOut size={17} /></button>
        </div>
      </header>
      <main className="qa-ceremony-layout">
        <section className="qa-champion-stage" key={replay}>
          <div className="qa-ceremony-aura" aria-hidden="true" />
          
          {/* 10.2 Designed Hall of Fame Title */}
          <div className="qa-hof-title-container">
            <div className="qa-hof-crest">
              <div className="qa-hof-crest-line" />
              <Crown className="w-6 h-6 text-[#FFE2A0] fill-[#F4CF75] animate-pulse drop-shadow-[0_0_12px_#F4CF75]" />
              <div className="qa-hof-crest-line right" />
            </div>
            <h1 className="qa-hof-title-main">{mode === 'live' ? 'BẢNG VÀNG TIKTOK LIVE' : 'BẢNG VÀNG VOCABFLOW'}</h1>
            <p className="qa-hof-title-sub">
              <span>★</span>
              <span>THE CHAMPIONS OF THIS MATCH • VINH DANH CAO THỦ</span>
              <span>★</span>
            </p>
          </div>
          
          <div className="qa-ceremony-podium">
            {podium.map((player, index) => {
              const rank = [2, 1, 3][index];
              const tier: TrophyTier = rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze';
              const cupSize = rank === 1 ? 66 : rank === 2 ? 52 : 48;
              return (
                <div key={rank} className="qa-ceremony-place qa-specular" data-rank={rank} data-empty={!player}>
                  {player ? (
                    <>
                      <div className="qa-podium-trophy-wrap">
                        <ChampionshipCup
                          tier={tier}
                          size={cupSize}
                          showGlow={true}
                          showWreath={rank === 1}
                          className="qa-podium-trophy"
                        />
                      </div>
                      <div className="qa-podium-avatar-wrap">
                        <Avatar name={player.displayName} src={player.avatar} size={rank === 1 ? "lg" : "md"} />
                        <RankMedal rank={rank} />
                      </div>
                      <strong className="qa-name" title={player.displayName}>
                        {player.displayName}{player.isCurrentUser && ' (Bạn)'}
                      </strong>
                      {mode === 'live' && player.username && <small className="qa-player-handle">@{player.username}</small>}
                      <b><AnimatedScore value={player.score} delay={(3 - rank) * 100 + 1} /> <small>điểm</small></b>
                      <small className="qa-accuracy">{player.correctCount != null ? `${player.correctCount}/${total} đúng` : '—'}</small>
                    </>
                  ) : (
                    <div className="qa-podium-placeholder">
                      <div className="qa-podium-trophy-wrap opacity-40">
                        <ChampionshipCup tier={tier} size={cupSize} showGlow={false} className="qa-podium-trophy" />
                      </div>
                      <div className="qa-podium-avatar-wrap is-placeholder">
                        <RankMedal rank={rank} />
                      </div>
                      <strong className="qa-name text-slate-400">
                        {rank === 1 ? 'Chờ Quán quân' : rank === 2 ? 'Chờ Á quân' : 'Chờ Quý quân'}
                      </strong>
                      <b>0 <small>điểm</small></b>
                      <small className="qa-accuracy">— đúng</small>
                    </div>
                  )}
                  <div className={`qa-ceremony-pedestal qa-specular rank-${rank}`}>
                    <strong>#{rank}</strong>
                    {rank === 1 && <span>Quán quân</span>}
                    {rank === 2 && <span>Á quân</span>}
                    {rank === 3 && <span>Quý quân</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="qa-panel qa-final-rankings">
          <div className="flex items-center gap-2 mb-3">
            <Award className="w-5 h-5 text-[#F4CF75]" />
            <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-[#FFE2A0] to-[#F4CF75] m-0">
              Bảng Vàng Đấu Thủ (Top 4–10)
            </h2>
          </div>
          {!displayRemaining.length && <p className="qa-ceremony-empty">Chưa có kết quả từ hạng 4.</p>}
          <div className="qa-final-table-scroll" tabIndex={0} role="region" aria-label="Xếp hạng từ hạng 4">
            <table className="qa-final-table">
              <thead>
                <tr>
                  <th scope="col">Hạng</th>
                  <th scope="col">Người chơi</th>
                  <th scope="col" className="qa-final-secondary">Số câu đúng</th>
                  <th scope="col" className="qa-final-secondary">Chuỗi dài nhất</th>
                  <th scope="col">Điểm</th>
                </tr>
              </thead>
              <tbody>
                {displayRemaining.map((player, index) => {
                  const isPlaceholder = (player as any).isEmptyPlaceholder;
                  return (
                    <tr key={player.userId} data-current={player.isCurrentUser} data-empty={isPlaceholder}>
                      <td>#{player.rank ?? index + 4}</td>
                      <th scope="row">
                        <span className="qa-final-player">
                          {!isPlaceholder && <Avatar name={player.displayName} src={player.avatar} size="sm" />}
                          <span className={isPlaceholder ? 'text-slate-500 italic' : ''}>
                            {player.displayName}
                          </span>
                          {player.isCurrentUser && <small>(Bạn)</small>}
                        </span>
                      </th>
                      <td className="qa-final-secondary">{player.correctCount != null ? `${player.correctCount}/${total}` : '—'}</td>
                      <td className="qa-final-secondary">{player.bestStreak ?? '—'}</td>
                      <td>{isPlaceholder ? '—' : <AnimatedScore value={player.score} delay={1} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <AwardsGallery ranking={ranking} fastest={fastest} />
        <dl className="qa-result-stats">
          <div><dt>Số câu</dt><dd>{total}</dd></div>
          {totalValidComments != null && <div><dt>Bình luận hợp lệ</dt><dd>{format.format(totalValidComments)}</dd></div>}
          <div><dt>Thời gian</dt><dd>{time(elapsed)}</dd></div>
          {mode === 'live' && <div><dt>Điểm đã trao</dt><dd>{format.format(ranking.reduce((sum, player) => sum + player.score, 0))}</dd></div>}
          <div><dt>Người tham gia</dt><dd>{format.format(participants ?? leaders.length)}</dd></div>
          <div>
            <dt>Lượt trả lời đúng</dt>
            <dd>{format.format(totalCorrectAnswers ?? ranking.reduce((sum, player) => sum + (player.correctCount ?? 0), 0))}</dd>
          </div>
        </dl>
        {playerReview && <p className="qa-player-summary">
          {playerReview.items.reduce((sum, item) => sum + item.scoreEarned, 0)} điểm · {playerReview.items.filter(item => item.isCorrect).length} đúng · {playerReview.items.filter(item => item.selectedText && !item.isCorrect).length} sai · {playerReview.items.filter(item => !item.selectedText).length} chưa trả lời · {time(Math.floor(playerReview.durationMs / 1000))}
        </p>}
        <div className="qa-result-actions">
          {Boolean(history?.length) && <button ref={reviewButton} type="button" className="qa-specular qa-btn-review" onClick={() => setReviewOpen(true)}>
            <BookOpen size={16} />
            <span>Xem lại chi tiết đáp án</span>
          </button>}
          {Boolean(history?.length) && <button
            type="button"
            className="qa-specular qa-btn-review bg-[#1F1C42]/60 border-[#7967F2]/40 text-[#A79AFF] hover:bg-[#7967F2]/30"
            onClick={() => setReconOpen(true)}
          >
            <ShieldCheck size={16} />
            <span>Đối soát điểm</span>
          </button>}
          <button type="button" className="qa-specular qa-btn-next" onClick={onNext ?? onLeave}>
            <RotateCcw size={16} />
            <span>{onNext ? 'Phòng tiếp theo' : 'Về phòng chờ'}</span>
          </button>
        </div>
      </main>
      <QuestionReviewModal
        isOpen={reviewOpen}
        onClose={() => {
          setReviewOpen(false);
          reviewButton.current?.focus();
        }}
        history={history as any}
        totalRounds={total}
      />
      <ScoreReconciliationModal
        isOpen={reconOpen}
        onClose={() => setReconOpen(false)}
        onOpenReview={() => setReviewOpen(true)}
        matchTitle={title}
        history={history as any}
        totalRounds={total}
      />
    </div>
  );
}

export function QuizRoomEditor({
  draft,
  onClose,
  onSave,
}: {
  draft: QuizRoomDraft;
  onClose: () => void;
  onSave: (draft: QuizRoomDraft, done: (error?: string) => void) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal?.();
    return () => { if (element?.open) element.close(); };
  }, []);
  const [questions, setQuestions] = React.useState(draft.questions);
  const [settings, setSettings] = useState(draft.settings ?? {});
  const numericFields = draft.isLiveMode ? [
    { key: 'revealSec', label: 'Giây công bố đáp án', min: 1, max: 60, initial: 5 },
    { key: 'chartSec', label: 'Giây xem tỷ lệ', min: 1, max: 60, initial: 4 },
    { key: 'rankingSec', label: 'Giây xem Top 10', min: 1, max: 60, initial: 5 },
    { key: 'liveBasePoints', label: 'Điểm mỗi đáp án đúng', min: 0, max: 10000, initial: 0 },
  ] as const : [
    { key: 'wrongPoints', label: 'Điểm trừ cho đáp án sai', min: 0, max: 10000, initial: 0 },
  ] as const;
  const speedPoints = [30, 20, 15].map((points, index) => settings.speedPoints?.[index] ?? points);
  const toLocalInput = (value?: number | null) => value
    ? new Date(value - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '';
  const [startsAt, setStartsAt] = useState(() => toLocalInput(draft.startsAt));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(draft.endsAt));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const move = (index: number, by: number) => {
    const next = [...questions];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    setQuestions(next);
  };
  const update = (index: number, patch: Partial<QuizRoomDraft['questions'][0]>) => {
    setQuestions(current => current.map((q, i) => i === index ? { ...q, ...patch } : q));
  };
  return (
    <dialog ref={dialog} className="qa-editor" aria-labelledby="qa-editor-title" onCancel={event => { event.preventDefault(); onClose(); }}>
      <form
        method="dialog"
        onSubmit={event => {
          event.preventDefault();
          setSaving(true);
          setError(undefined);
          onSave({ questions, settings, startsAt: startsAt ? Date.parse(startsAt) : null, endsAt: endsAt ? Date.parse(endsAt) : null }, err => {
            setSaving(false);
            if (err) setError(err);
            else onClose();
          });
        }}
      >
        <header>
          <h2 id="qa-editor-title">Quản lý bộ câu hỏi</h2>
          <button type="button" aria-label="Đóng" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="qa-editor-options">
          <label>Bắt đầu<input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} /></label>
          <label>Kết thúc<input type="datetime-local" value={endsAt} onChange={event => setEndsAt(event.target.value)} /></label>
          <label>Nhập câu hỏi (JSON)<input type="file" accept=".json,application/json" onChange={async event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (!file) return;
            try {
              if (file.size > 250_000) throw new Error();
              const parsed = JSON.parse(await file.text());
              const rows = Array.isArray(parsed) ? parsed : parsed.questions;
              if (!Array.isArray(rows) || rows.length === 0 || rows.length + questions.length > 50 ||
                  rows.some(row => !row || typeof row.prompt !== 'string' ||
                    (row.options !== undefined && (!Array.isArray(row.options) || row.options.some((option: unknown) => typeof option !== 'string'))))) throw new Error();
              setQuestions(current => [...current, ...rows.map(row => ({ ...row, id: globalThis.crypto.randomUUID() }))]);
              setError(undefined);
            } catch {
              setError('Dùng mảng JSON gồm các câu có trường prompt và đáp án. Một phòng tối đa 50 câu.');
            }
          }} /></label>
        </div>
        {draft.isLiveMode !== undefined && (
          <div className="qa-editor-options">
            {numericFields.map(({ key, label, min, max, initial }) => (
              <label key={key}>{label}<input type="number" min={min} max={max} placeholder={String(initial)}
                value={settings[key] ?? ''}
                onChange={event => setSettings({ ...settings, [key]: event.target.value === '' ? undefined : event.target.valueAsNumber })} /></label>
            ))}
            {draft.isLiveMode ? <>
              <label><input type="checkbox" checked={settings.showExplanation !== false}
                onChange={event => setSettings({ ...settings, showExplanation: event.target.checked })} /> Hiện lời giải khi công bố</label>
              {speedPoints.map((points, index) => (
              <label key={index}>Điểm tốc độ hạng {index + 1}<input type="number" min={0} max={10000} required
                value={points}
                onChange={event => setSettings({
                  ...settings, speedPoints: speedPoints.map((value, place) => place === index ? event.target.valueAsNumber : value),
                })} /></label>
            ))}</> : (
              <>
                <label>Kiểu Battle<select value={settings.gameplayFormat ?? 'ROUND_BY_ROUND'}
                  onChange={event => setSettings({ ...settings, gameplayFormat: event.target.value as NonNullable<QuizRoomDraft['settings']>['gameplayFormat'] })}>
                  <option value="ROUND_BY_ROUND">Đếm ngược từng câu</option>
                  <option value="TIMED_RUN">Tính thời gian hoàn thành toàn bài</option>
                  <option value="EXAM">Làm bài kiểm tra</option>
                </select></label>
                {settings.gameplayFormat && settings.gameplayFormat !== 'ROUND_BY_ROUND' && (
                  <>
                    <label>Tổng giây làm bài<input type="number" placeholder="600" max={14400}
                      min={settings.gameplayFormat === 'EXAM' ? 60 : 0} value={settings.examTotalSeconds ?? ''}
                      onChange={event => setSettings({ ...settings, examTotalSeconds: event.target.value === '' ? undefined : event.target.valueAsNumber })} />
                      {settings.gameplayFormat === 'TIMED_RUN' && <span>Nhập 0 để bỏ giới hạn thời gian.</span>}
                    </label>
                    <label><input type="checkbox" checked={settings.showFinalLeaderboard !== false}
                      onChange={event => setSettings({ ...settings, showFinalLeaderboard: event.target.checked })} /> Hiện bảng xếp hạng khi kết thúc</label>
                  </>
                )}
                {(!settings.gameplayFormat || settings.gameplayFormat === 'ROUND_BY_ROUND') && <>
                <label><input type="checkbox" checked={settings.roundUntimed !== true}
                  onChange={event => setSettings({ ...settings, roundUntimed: !event.target.checked })} /> Giới hạn thời gian từng câu</label>
                <label><input type="checkbox" checked={settings.useSpeedBonus !== false}
                  onChange={event => setSettings({ ...settings, useSpeedBonus: event.target.checked })} /> Tính điểm theo tốc độ</label>
                <label><input type="checkbox" checked={settings.showLeaderboard !== false}
                  onChange={event => setSettings({ ...settings, showLeaderboard: event.target.checked })} /> Hiện bảng xếp hạng khi đấu</label>
                <label><input type="checkbox" checked={settings.showAnswerAfterEach !== false}
                  onChange={event => setSettings({ ...settings, showAnswerAfterEach: event.target.checked })} /> Công bố đáp án sau mỗi câu</label>
                </>}
                <label><input type="checkbox" checked={settings.allowSpectators !== false}
                  onChange={event => setSettings({ ...settings, allowSpectators: event.target.checked })} /> Cho phép xem màn đấu</label>
              </>
            )}
          </div>
        )}
        <div className="qa-editor-questions">
          {questions.map((question, index) => (
            <details key={question.id || index} open={index === 0}>
              <summary><strong>Câu {index + 1}:</strong> {question.prompt || 'Chưa nhập đề bài'}</summary>
              <label>Đề bài<input required maxLength={500} value={question.prompt} onChange={event => update(index, { prompt: event.target.value })} /></label>
              <div className="qa-editor-options">
                <label>Loại câu hỏi<select value={question.options ? 'choice' : 'text'} onChange={event => update(index,
                  event.target.value === 'choice' ? { options: ['', '', '', ''], correctOptionIndex: 0 }
                    : { options: undefined, correctOptionIndex: undefined, correctAnswer: '' })}>
                  <option value="choice">Trắc nghiệm</option><option value="text">Nhập văn bản</option>
                </select></label>
                <label>Điểm câu hỏi<input type="number" min={0} max={10000} value={question.points ?? ''} onChange={event => update(index, { points: event.target.value ? Number(event.target.value) : undefined })} /></label>
                <label>Giây trả lời<input type="number" min={5} max={120} value={question.durationSec ?? ''} onChange={event => update(index, { durationSec: event.target.value ? Number(event.target.value) : undefined })} /></label>
                <label>URL ảnh<input type="url" value={question.imageUrl ?? ''} onChange={event => update(index, { imageUrl: event.target.value })} /></label>
                <label>URL âm thanh<input type="url" value={question.audioUrl ?? ''} onChange={event => update(index, { audioUrl: event.target.value })} /></label>
              </div>
              {question.options ? (
                <>
                  <div className="qa-editor-options">
                    {question.options.map((option, i) => (
                      <label key={i}>
                        {LETTERS[i]}
                        <input
                          required
                          maxLength={300}
                          value={option}
                          onChange={event =>
                            update(index, {
                              options: question.options?.map((value, j) => (i === j ? event.target.value : value)),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label>
                    Đáp án đúng
                    <select
                      value={question.correctOptionIndex ?? 0}
                      onChange={event => update(index, { correctOptionIndex: Number(event.target.value) })}
                    >
                      {question.options.map((_, i) => (
                        <option key={i} value={i}>{LETTERS[i]}</option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <label>Đáp án đúng<input required maxLength={300} value={question.correctAnswer} onChange={event => update(index, { correctAnswer: event.target.value })} /></label>
              )}
              <label>Lời giải<textarea maxLength={1200} value={question.explanation ?? ''} onChange={event => update(index, { explanation: event.target.value })} /></label>
              <div className="qa-editor-actions">
                <button type="button" disabled={index === 0} onClick={() => move(index, -1)}>Lên</button>
                <button type="button" disabled={index === questions.length - 1} onClick={() => move(index, 1)}>Xuống</button>
                <button type="button" disabled={questions.length === 1} onClick={() => setQuestions(current => current.filter((_, i) => i !== index))}>Xóa câu</button>
              </div>
            </details>
          ))}
        </div>
        <div className="qa-editor-actions">
          <button
            type="button"
            disabled={questions.length >= 50}
            onClick={() =>
              setQuestions(current => [
                ...current,
                {
                  id: 'new-' + (globalThis.crypto?.randomUUID?.() ?? String(Date.now())),
                  prompt: '',
                  correctAnswer: '',
                  correctOptionIndex: 0,
                  options: ['', '', '', ''],
                },
              ])
            }
          >
            Thêm câu hỏi
          </button>
          <button disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu Quiz'}</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>
  );
}

export function QuizWaitingScreen({
  title,
  mode,
  connected,
  audience,
  tiktokConnected,
  onLeave,
  code,
  total,
  countdown,
  startsAt,
  starting,
  players,
  onStart,
  onJoin,
  spectator,
  onEdit,
  onSettings,
  error,
}: {
  title: string;
  mode: QuizArenaProps['mode'];
  connected: boolean;
  audience?: number | null;
  tiktokConnected?: boolean;
  onLeave: () => void;
  code: string;
  total: number;
  countdown: number | null;
  startsAt: number | null;
  starting: boolean;
  players?: Array<{ userId: string; displayName?: string; name?: string; avatar?: string; isHost?: boolean; score?: number; isCurrentUser?: boolean }>;
  onStart?: () => void;
  onJoin?: () => void;
  spectator?: boolean;
  onEdit?: () => void;
  onSettings?: () => void;
  error?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const handleCopyCode = () => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isCountingDown = starting || (countdown != null && countdown > 0);
  const [scheduleSeconds, setScheduleSeconds] = useState(0);
  useEffect(() => {
    if (!startsAt) return;
    const tick = () => setScheduleSeconds(Math.max(0, Math.ceil((startsAt - Date.now()) / 1000)));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [startsAt]);
  const remainingSec = countdown != null
    ? countdown
    : startsAt != null
    ? Math.max(0, Math.ceil((startsAt - Date.now()) / 1000))
    : 3;

  useEffect(() => {
    if (isCountingDown && remainingSec > 0) {
      try {
        playCountdownTickSound();
      } catch {
        // audio unlock fallback
      }
    }
  }, [isCountingDown, remainingSec]);

  const displayPlayerCount = players?.length ?? audience ?? 0;

  return (
    <div className="quiz-arena qa-lobby" data-mode={mode}>
      <QuizHeader
        title={title}
        mode={mode}
        audience={displayPlayerCount}
        connected={connected}
        tiktokConnected={tiktokConnected}
        sessionLabel={isCountingDown ? 'Sắp bắt đầu' : 'Phòng chờ'}
        onLeave={onLeave}
        host={onSettings ? { onSettings } : undefined}
      />

      {/* 04. START COUNTDOWN — FULL-SCREEN 3-2-1-GO OVERLAY */}
      {isCountingDown && (
        <div className="qa-start-countdown-overlay select-none animate-fade-in">
          <div className="flex items-center gap-2 mb-2">
            <VocabFlowLogo size="sm" alt="" />
            <span className="text-xs font-black uppercase tracking-widest text-[#A79AFF]">
              VocabFlow Tournament Arena
            </span>
          </div>

          <h3 className="text-base sm:text-xl font-black text-white mb-2 tracking-tight">
            {title}
          </h3>

          <div className="px-4 py-1 rounded-full bg-[#7967F2]/25 border border-[#7967F2]/50 text-[#A79AFF] font-black text-xs uppercase tracking-widest mb-6 shadow-sm">
            GET READY • CHUẨN BỊ BẮT ĐẦU
          </div>

          {/* Central Pulsing Halo Ring & Scaling Number */}
          <div className="relative flex items-center justify-center w-64 h-64">
            <div key={`ring-${remainingSec}`} className="qa-start-ring-pulse" />
            <span key={`num-${remainingSec}`} className="qa-start-num-animated">
              {remainingSec <= 0 ? 'GO!' : remainingSec}
            </span>
          </div>

          <div className="qa-waiting-starting-notice mt-4 text-center">
            <span className="qa-pulse-dot mr-2 inline-block" />
            <span className="text-xs sm:text-sm text-slate-200 font-bold">
              Phòng đang đếm ngược bắt đầu... Hãy sẵn sàng!
            </span>
            <p className="text-xs text-slate-400 mt-1">Trận đấu đang chuẩn bị bắt đầu...</p>
          </div>
        </div>
      )}

      {startsAt && !isCountingDown && <p className="qa-schedule-note" role="status">
        Lịch bắt đầu · {new Date(startsAt).toLocaleString('vi-VN')} · Còn {time(scheduleSeconds)}
      </p>}
      <main className="qa-waiting">
        <div className="qa-waiting-card qa-lobby-stage border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
          {/* Badge */}
          <div className="qa-waiting-badge">
            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-ping" />
            <span>{mode === 'live' ? 'PHÒNG ĐẤU LIVE TOURNAMENT' : 'ĐẤU TRƯỜNG TRANH TÀI'}</span>
          </div>

          <h1 className="qa-lobby-title">{title}</h1>

          {/* Room PIN container with 1-click copy */}
          <div className="qa-room-code-wrap">
            <span className="qa-room-code-label">Mã phòng</span>
            <strong className="qa-room-code">{code}</strong>
            <button type="button" className="qa-code-copy-btn" onClick={handleCopyCode} title="Sao chép mã phòng">
              {copied ? 'Đã chép!' : 'Sao chép'}
            </button>
          </div>

          {/* 3-metric tournament overview grid */}
          <div className="qa-lobby-metrics-grid">
            <div className="qa-lobby-metric-card">
              <span className="qa-lobby-metric-label">Số câu hỏi</span>
              <strong className="qa-lobby-metric-val">{total} <small>câu</small></strong>
            </div>
            <div className="qa-lobby-metric-card">
              <span className="qa-lobby-metric-label">Đấu thủ</span>
              <strong className="qa-lobby-metric-val">{displayPlayerCount} <small>người</small></strong>
            </div>
            <div className="qa-lobby-metric-card">
              <span className="qa-lobby-metric-label">Trạng thái</span>
              <strong className="qa-lobby-metric-val text-[#10B981]">{spectator ? 'Đang xem' : connected ? 'Đang chờ' : 'Mất kết nối'}</strong>
            </div>
          </div>

          {/* LIVE PLAYERS IN LOBBY GRID */}
          <div className="qa-lobby-players-section w-full mt-5 pt-5 border-t border-white/10 text-left">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Users size={16} className="text-[#38BDF8]" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-200">
                  Đấu Thủ Trong Phòng ({displayPlayerCount})
                </h3>
              </div>
              <span className="text-[11px] text-slate-400 font-medium">
                {onStart ? 'Bạn là chủ phòng' : 'Đang chờ'}
              </span>
            </div>

            {players && players.length > 0 ? (
              <div className="qa-lobby-roster grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[220px] overflow-y-auto p-1 custom-scrollbar">
                {players.map((p, idx) => (
                  <div
                    key={p.userId || idx}
                    className={`p-2 rounded-xl border flex items-center gap-2 transition-all duration-200 ${
                      p.isHost
                        ? 'bg-amber-500/15 border-amber-400/40 shadow-sm'
                        : 'bg-white/5 border-white/10 hover:border-white/20'
                    }`}
                  >
                    <UserAvatar
                      src={p.avatar}
                      name={p.displayName || p.name || `Đấu thủ ${idx + 1}`}
                      size="sm"
                      ringColor={p.isHost ? 'ring-amber-400' : 'ring-indigo-400'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-white truncate block">
                          {p.displayName || p.name || `Đấu thủ ${idx + 1}`}
                        </span>
                        {p.isHost && (
                          <Crown size={12} className="text-amber-400 shrink-0 fill-amber-400" aria-label="Chủ phòng" />
                        )}
                      </div>
                      <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-0.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block shrink-0 animate-pulse" />
                        Sẵn sàng
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-white/5 border border-dashed border-white/10 text-center">
                <p className="text-xs text-slate-400">
                  Chưa có đấu thủ khác tham gia. Hãy gửi mã phòng <b>{code}</b> để mời bạn bè!
                </p>
              </div>
            )}
          </div>

          {/* Status note */}
          <div className="qa-waiting-status-banner mt-4">
            <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
            <span>
              {onStart ? 'Bạn có thể bắt đầu khi người chơi đã vào phòng.' : connected ? 'Đang chờ chủ phòng bắt đầu.' : 'Đang kết nối phòng.'}
            </span>
          </div>

          {error && <p className="qa-error-notice" role="alert">{error}</p>}

          {!isCountingDown && (
            <div className="qa-waiting-actions mt-3 flex flex-wrap items-center justify-center gap-3">
              {onStart && !(startsAt && scheduleSeconds > 0) && (
                <button type="button" className="qa-btn-primary flex items-center gap-2" onClick={onStart}>
                  <Play size={16} className="fill-current" />
                  <span>Bắt đầu ngay</span>
                </button>
              )}
              {onJoin && <button type="button" className="qa-btn-primary" onClick={onJoin}>Tham gia thi đấu</button>}
              {onEdit && (
                <button type="button" className="qa-btn-secondary" onClick={onEdit}>
                  Sửa câu hỏi
                </button>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
