import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LogOut, Square, Volume2, Clock, Activity, VolumeX, Settings, Users, Pause, Play, Trophy } from 'lucide-react';
import { ChampionshipCup } from '@vocabflow/shared/src/components/arena/ChampionshipCup';
import { UserAvatar } from '@vocabflow/shared/src/components/arena/UserAvatar';
import { ArenaHeaderFrame, EnergyDivider, LeaderboardFrame } from './AstralFrames';
import './arena-stage.css';
import './astral-arena.css';
import '@vocabflow/shared/src/components/arena/arena-quiz-frames.css';
import '@vocabflow/shared/src/components/arena/tournament-gameplay.css';

export const OPTION_KEYS = ['A', 'B', 'C', 'D'];

function formatUptime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m < 60) {
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h < 10 ? '0' : ''}${h}:${remM < 10 ? '0' : ''}${remM}:${s < 10 ? '0' : ''}${s}`;
}

export interface ArenaQuestion {
  id: string;
  points?: number;
  imageUrl?: string;
  prompt: string;
  options?: string[];
  targetWord?: string;
  audioUrl?: string;
  category?: string;
  difficulty?: number | string;
}

export interface ArenaPlayer {
  userId: string;
  displayName: string;
  score: number;
  avatar?: string;
  gender?: 'male' | 'female' | null;
  avatarAge?: 'child' | 'teen' | 'adult' | null;
  rank?: number;
  isCurrentUser?: boolean;
  username?: string;
  correctCount?: number;
  answeredCount?: number;
  totalResponseTimeMs?: number;
}

export function choiceText(value: string) {
  return value.replace(/^[ABCD][.)\:]\s*/i, '');
}

export function ArenaHeader({
  live,
  title,
  hostName,
  onPause,
  paused,
  audience,
  tiktokConnected,
  receivedComments = 0,
  soundEnabled,
  onToggleSound,
  onSettings,
  round,
  total,
  uptimeSec,
  latencyMs,
  onExit,
  onEnd,
  isMobile,
  onToggleMobile,
}: {
  live?: boolean;
  title?: string;
  hostName?: string;
  onPause?: () => void;
  paused?: boolean;
  audience?: number | null;
  tiktokConnected?: boolean;
  receivedComments?: number;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  onSettings?: () => void;
  round: number;
  total: number;
  uptimeSec?: number;
  latencyMs?: number;
  onExit?: () => void;
  onEnd?: () => void;
  isMobile?: boolean;
  onToggleMobile?: () => void;
}) {
  return (
    <ArenaHeaderFrame className="arena-bar">
      <div className="arena-brand">
        <img src="/vocabflow-logo-64.png" alt="VocabFlow" width="34" height="34" />
        <div className="arena-brand-text">
          <h1>
            {title || 'VocabFlow'}
          </h1>
          <p>{live ? 'TikTok Live' : 'Battle'}{hostName ? ` · Chủ phòng: ${hostName}` : ''}</p>
        </div>
      </div>

      <div className="arena-round">
        <div className="arena-round-labels">
          <span>{`Câu ${round}/${total}`}</span>
        </div>
      </div>

      {live && <div className="tournament-broadcast-indicators">
        <span data-ready={tiktokConnected} aria-label={tiktokConnected ? (receivedComments ? `Đang nhận bình luận, đã nhận ${receivedComments}` : 'Đã kết nối TikTok, đang chờ bình luận') : 'TikTok chưa kết nối'}>
          {tiktokConnected ? (receivedComments ? `Đã nhận ${receivedComments} bình luận` : 'Đang chờ bình luận') : 'TikTok chưa kết nối'}
        </span>
        {audience != null && <span><Users size={15} aria-hidden="true" /> {audience.toLocaleString('vi-VN')}</span>}
      </div>}
      {onToggleSound && <button type="button" onClick={onToggleSound} aria-pressed={soundEnabled} title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'} aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'} className="arena-button arena-icon-button tournament-sound">
        {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>}
      {onSettings && <button type="button" onClick={onSettings} title="Cấu hình TikTok" aria-label="Cấu hình TikTok" className="arena-button arena-icon-button tournament-sound"><Settings size={18} /></button>}
      <div className="arena-header-diagnostics">
        {typeof uptimeSec === 'number' && (
          <div className="arena-diagnostic-chip" title="Thời gian phòng mở">
            <Clock size={12} className="text-cyan-400" />
            <span>{formatUptime(uptimeSec)}</span>
          </div>
        )}
        {typeof latencyMs === 'number' && (
          <div className="arena-diagnostic-chip" title="Độ trễ kết nối máy chủ">
            <Activity
              size={12}
              className={
                latencyMs < 80
                  ? 'text-emerald-400'
                  : latencyMs < 180
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }
            />
            <span
              className={
                latencyMs < 80
                  ? 'text-emerald-300'
                  : latencyMs < 180
                  ? 'text-amber-300'
                  : 'text-rose-300'
              }
            >
              {latencyMs}ms
            </span>
          </div>
        )}
      </div>

      <div className="arena-header-actions">
        {onPause && (
          <button type="button" className="arena-button arena-icon-button" aria-label={paused ? 'Tiếp tục' : 'Tạm dừng'} onClick={onPause}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
        {onEnd && (
          <button className="arena-button arena-end-button" aria-label="Kết thúc trận" onClick={onEnd} title="Kết thúc trận">
            <Square className="arena-end-icon" size={15} aria-hidden="true" />
            <span className="arena-end-text">Kết thúc</span>
          </button>
        )}
        {onExit && (
          <button className="arena-button arena-icon-button arena-exit-btn" aria-label="Rời phòng" onClick={onExit} title="Rời phòng">
            <LogOut size={16} />
          </button>
        )}
      </div>
    </ArenaHeaderFrame>
  );
}

export function ArenaClock({
  seconds,
  duration,
  label,
  untimed,
  round,
  total,
}: {
  seconds: number;
  duration: number;
  label: string;
  untimed?: boolean;
  round?: number;
  total?: number;
}) {
  const isUrgent = seconds <= 5;
  const clampedSec = Math.max(0, seconds);
  const formatted = clampedSec < 10 ? `0${clampedSec}` : `${clampedSec}`;

  return (
    <div className="arena-clock" data-urgent={isUrgent} role="timer" aria-label={untimed ? label : `${label} · ${clampedSec} giây`}>
      <div className="arena-clock-inner">
        <span className="arena-clock-label">
          <span className="arena-clock-dot" aria-hidden="true" />
          {round != null && total != null && <b className="tournament-round-copy">Câu {round}/{total} · </b>}{label}
        </span>
        {untimed ? <span className="arena-clock-label">Không giới hạn</span> : (
          <strong className="arena-clock-value">{formatted}<small>s</small></strong>
        )}
      </div>
      {!untimed && <svg className="tournament-timer-ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" />
        <circle cx="24" cy="24" r="21" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - Math.min(100, 100 * clampedSec / Math.max(1, duration))} />
      </svg>}
    </div>
  );
}

export function ArenaPrompt({
  question,
  onAudio,
}: {
  question: ArenaQuestion;
  onAudio?: () => void;
}) {
  return (
    <div className="arena-prompt">
      <div className="arena-prompt-header">
        {question.category && (
          <span className="astral-subject">{question.category}</span>
        )}
        {question.points !== undefined && <span>{question.points} điểm</span>}
      </div>

      <div className="arena-prompt-body">
        <p className="arena-question-text">{question.prompt}</p>
        {question.imageUrl && <img className="tournament-question-media" src={question.imageUrl} alt="Hình minh họa câu hỏi" />}
        {onAudio && (
          <button
            className="arena-button arena-icon-button arena-audio-btn"
            type="button"
            aria-label="Phát âm"
            onClick={onAudio}
          >
            <Volume2 size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ArenaPlace({ rank }: { rank: number }) {
  return (
    <span className="arena-place" data-rank={rank} aria-label={`Hạng ${rank}`}>
      {rank <= 3 ? (
        <ChampionshipCup tier={rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze'} size={18} showGlow={false} />
      ) : (
        rank
      )}
    </span>
  );
}

export function ArenaRanking({
  players,
  title,
  limit = 3,
}: {
  players: ArenaPlayer[];
  title: string;
  limit?: number;
}) {
  const list = useRef<HTMLOListElement>(null);
  const positions = useRef(new Map<string, number>());
  const movements = useRef(new WeakMap<HTMLElement, Animation>());
  useLayoutEffect(() => {
    const node = list.current;
    if (!node) return;
    const rows = Array.from(node.querySelectorAll<HTMLElement>('[data-player]'));
    const next = new Map(rows.map(row => [row.dataset.player!, row.offsetTop]));
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      for (const row of rows) {
        const id = row.dataset.player!;
        const old = positions.current.get(id);
        if (old === undefined || old === next.get(id) || !row.animate) continue;
        const currentOffset = row.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop;
        movements.current.get(row)?.cancel();
        const previousAnimationOffset = currentOffset - (row.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop);
        const offset = old - next.get(id)! + previousAnimationOffset;
        movements.current.set(row, row.animate(
          [{ transform: `translateY(${offset}px)` }, { transform: 'translateY(0)' }],
          { duration: 280, easing: 'ease-out' },
        ));
      }
    }
    positions.current = next;
  }, [players, limit]);
  const leaders = players.slice(0, limit);
  const ownPlayer = players.slice(limit).find(player => player.isCurrentUser);
  return (
    <LeaderboardFrame className="arena-panel arena-ranking">
      <div className="arena-panel-heading">
        <h2>
          <Trophy size={16} aria-hidden="true" /> {title}
        </h2>
      </div>
      <EnergyDivider />
      {!players.length && <p className="arena-empty">Chưa có điểm</p>}
      <ol ref={list} className="arena-list" tabIndex={players.length ? 0 : undefined} aria-label={title}>
        {(ownPlayer ? [...leaders, ownPlayer] : leaders).map((player, index) => (
          <RankingRow key={player.userId} player={player} rank={player.rank ?? index + 1}>
            <ArenaPlace rank={player.rank ?? index + 1} />
            <UserAvatar src={player.avatar} name={player.displayName} gender={player.gender} ageGroup={player.avatarAge} size="sm" className="tournament-ranking-avatar" />
            <span className="arena-player-details">
              <b className="arena-player-name" title={player.displayName}>
                {player.username ? `@${player.username}` : player.displayName}
              </b>
              {typeof player.answeredCount === 'number' && (
                <small className="arena-player-stats">
                  {player.correctCount ?? 0}/{player.answeredCount} đúng
                  {player.answeredCount > 0 && ` · ${Math.round(((player.correctCount ?? 0) / player.answeredCount) * 100)}%`}
                  {player.answeredCount > 0 && typeof player.totalResponseTimeMs === 'number' && ` · ${(player.totalResponseTimeMs / player.answeredCount / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}s`}
                </small>
              )}
            </span>
            <strong className="arena-player-score">
              <AnimatedScore value={player.score} /> đ
            </strong>
          </RankingRow>
        ))}
      </ol>
    </LeaderboardFrame>
  );
}

function RankingRow({
  player,
  rank,
  children,
}: {
  player: ArenaPlayer;
  rank: number;
  children: React.ReactNode;
}) {
  const previous = useRef(rank);
  const previousScore = useRef(player.score);
  const [scoreDelta, setScoreDelta] = useState<{ value: number; score: number }>();
  useEffect(() => {
    if (previousScore.current === player.score) return;
    setScoreDelta({ value: player.score - previousScore.current, score: player.score });
    previousScore.current = player.score;
    const timer = window.setTimeout(() => setScoreDelta(undefined), 1250);
    return () => window.clearTimeout(timer);
  }, [player.score]);
  const [change, setChange] = useState(0);

  useEffect(() => {
    if (previous.current === rank) return;
    setChange(previous.current - rank);
    previous.current = rank;
    const timer = window.setTimeout(() => setChange(0), 2200);
    return () => window.clearTimeout(timer);
  }, [rank]);

  return (
    <li
      data-player={player.userId}
      data-current={player.isCurrentUser}
      data-medal={rank <= 3 ? rank : undefined}
      data-moved={change !== 0}
      className="arena-rank-row"
    >
      {children}
      {scoreDelta && <strong key={scoreDelta.score} className="quiz-score-delta" data-negative={scoreDelta.value < 0}>
        {scoreDelta.value > 0 ? '+' : ''}{scoreDelta.value} đ
      </strong>}
      {change !== 0 && (
        <span
          className="astral-rank-change"
          data-negative={change < 0}
          aria-label={change > 0 ? `Tăng ${change} bậc` : `Giảm ${-change} bậc`}
        >
          {change > 0 ? '↑' : '↓'}
          {Math.abs(change)}
        </span>
      )}
    </li>
  );
}

export function AnimatedScore({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);

  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      current.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const fraction = Math.min(1, (now - start) / 420);
      current.current = Math.round(from + (value - from) * (1 - (1 - fraction) ** 3));
      setShown(current.current);
      if (fraction < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span className="astral-score-value">{shown}</span>;
}
