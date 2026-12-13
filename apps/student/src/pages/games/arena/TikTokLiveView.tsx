import React from 'react';
import { UserAvatar } from '@vocabflow/shared/src/components/arena/UserAvatar';
import {
  ArenaPanel,
  AnswerFrame,
  QuestionStageFrame,
  RankFrame,
} from './AstralFrames';
import { ArenaExplanationCard } from './ArenaExplanationCard';
import { MessageSquare, Zap } from 'lucide-react';
import {
  ArenaClock,
  ArenaHeader,
  ArenaPlace,
  ArenaPrompt,
  ArenaRanking,
  choiceText,
  OPTION_KEYS,
  type ArenaPlayer,
  type ArenaQuestion,
} from './ArenaStage';
import { AnswerDistributionChart } from './AnswerDistributionChart';
import { VirtualizedFeed } from '@vocabflow/shared';

export interface LiveWinner {
  commenterId: string;
  displayName: string;
  answer: string;
  points: number;
  avatarUrl?: string;
  rank: number;
}

interface LiveComment {
  eventId: string;
  username?: string;
  avatarUrl?: string;
  displayName: string;
  commentText: string;
  answer?: string;
  accepted?: boolean;
  scoreAdded?: number;
  timestamp?: number;
}

export type LiveDisplayPhase = 'reveal' | 'chart' | 'ranking';

interface TikTokLiveViewProps {
  hostName?: string;
  onPause?: () => void;
  displayPhase?: LiveDisplayPhase;
  phaseDuration?: number;
  gameMode?: string;
  roomTitle?: string;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  audience?: number | null;
  tiktokConnected?: boolean;
  onSettings?: () => void;
  currentRound: number;
  totalRounds: number;
  question: ArenaQuestion;
  seconds: number;
  duration: number;
  resultSeconds: number | null;
  participants: ArenaPlayer[];
  comments: LiveComment[];
  votes: Record<string, number>;
  winners: LiveWinner[];
  correctOptionIndex?: number;
  correctAnswer?: string;
  acceptedAnswers?: string[];
  explanation?: string;
  paused: boolean;
  uptimeSec?: number;
  latencyMs?: number;
  themeColor?: string;
  isMobile?: boolean;
  onToggleMobile?: () => void;
  onLeaveRoom: () => void;
  onEnd?: () => void;
  onAudio?: () => void;
}

const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function livePhase(phase?: LiveDisplayPhase) {
  return phase ?? 'comments';
}

export function TikTokLiveView({
  gameMode, roomTitle, soundEnabled, onToggleSound, audience, tiktokConnected, onSettings,
  currentRound,
  totalRounds,
  question,
  seconds,
  duration,
  resultSeconds,
  displayPhase,
  phaseDuration,
  hostName,
  onPause,
  participants,
  comments,
  votes,
  winners,
  correctOptionIndex,
  correctAnswer,
  acceptedAnswers,
  explanation,
  paused,
  uptimeSec,
  latencyMs,
  themeColor,
  isMobile,
  onToggleMobile,
  onLeaveRoom,
  onEnd,
  onAudio,
}: TikTokLiveViewProps) {
  const phase = livePhase(displayPhase);
  const locked = resultSeconds !== null;

  const isRevealed = phase === 'reveal' || phase === 'chart';

  // Incoming comments are newest-first; show the newest at the bottom.
  const displayComments = [...comments].reverse();
  const rankById = new Map(participants.map(player => [player.userId, player.rank]));
  const playersByUsername = new Map(participants.filter(player => player.username).map(player => [player.username?.replace(/^@/, ''), player]));
  const choices = question.options ?? [];
  const chartProps = {
    options: choices,
    votes,
    revealed: isRevealed,
    correctOptionIndex,
    acceptedAnswers,
    responses: comments.filter((comment) => comment.accepted),
  };

  return (
    <div
      className="arena-shell arena-live tournament-gameplay"
      data-phase={phase}
      data-mode={gameMode}
      data-theme-color={themeColor}
      data-mobile={isMobile ? 'true' : undefined}
    >
      <ArenaHeader
        live title={roomTitle} hostName={hostName} onPause={onPause} paused={paused} audience={audience} tiktokConnected={tiktokConnected} receivedComments={comments.length}
        soundEnabled={soundEnabled} onToggleSound={onToggleSound} onSettings={onSettings}
        round={currentRound}
        total={totalRounds}
        uptimeSec={uptimeSec}
        latencyMs={latencyMs}
        onExit={onLeaveRoom}
        onEnd={onEnd}
        isMobile={isMobile}
        onToggleMobile={onToggleMobile}
      />

      <main className="arena-grid">
        {/* Dominant Main Question Stage */}
        <QuestionStageFrame className="arena-stage" aria-label="Câu hỏi" tabIndex={0}>
          <ArenaClock round={currentRound} total={totalRounds}
            seconds={locked ? resultSeconds : seconds}
            duration={locked ? phaseDuration ?? duration : duration}
            label={paused ? 'Tạm dừng' : phase === 'reveal' ? 'Công bố đáp án'
              : phase === 'chart' ? 'Tỷ lệ bình luận' : phase === 'ranking' ? 'Top 10' : 'Đang nhận đáp án'}
          />

          {phase !== 'ranking' && <div className="tournament-question-content">
            <ArenaPrompt question={question} onAudio={onAudio} />
          </div>}

          {phase === 'comments' && choices.length > 0 ? (
            <ol className="arena-choices">
              {choices.map((option, index) => (
                <AnswerFrame
                  passive
                  key={index}
                >
                  <span className="arena-key">{OPTION_KEYS[index]}</span>
                  <span className="arena-option-text">{choiceText(option)}</span>
                </AnswerFrame>
              ))}
            </ol>
          ) : null}

          {isRevealed && (correctOptionIndex !== undefined || correctAnswer || explanation) && (
            <div className="w-full my-2 animate-fade-in">
              <ArenaExplanationCard
                correctLetter={
                  correctOptionIndex !== undefined
                    ? OPTION_KEYS[correctOptionIndex]
                    : undefined
                }
                correctText={
                  correctOptionIndex !== undefined && choices[correctOptionIndex]
                    ? choiceText(choices[correctOptionIndex])
                    : correctAnswer
                }
                explanation={explanation}
                className="arena-explanation-compact w-full"
              />
            </div>
          )}

          {!locked && !choices.length && (
            <p className="arena-empty">Nhập từ còn thiếu trong bình luận</p>
          )}
        </QuestionStageFrame>

        <aside className="tournament-live-activity" aria-label="Hoạt động TikTok Live">
          {phase === 'ranking' ? null : phase === 'chart' ? (
            <AnswerDistributionChart {...chartProps} questionId={question.id} vertical={Boolean(choices.length)} animate />
          ) : phase === 'reveal' ? (
            <ArenaPanel className="arena-panel arena-winners">
              <div className="arena-panel-heading"><h2><Zap size={16} aria-hidden="true" /> Top 3 phản xạ câu này</h2></div>
              {winners.length ? (
                <ol className="arena-podium" data-reveal={isRevealed}>
                  {winners.slice(0, 3).map((winner) => (
                    <RankFrame key={winner.commenterId} rank={winner.rank}>
                      <ArenaPlace rank={winner.rank} />
                      <UserAvatar src={winner.avatarUrl} name={winner.displayName} size="md" />
                      <span className="tournament-comment-detail">
                        <b title={winner.displayName}>{winner.displayName}</b>
                        {rankById.has(winner.commenterId) && <small>Hạng phiên {rankById.get(winner.commenterId)}</small>}
                      </span>
                      <strong className="arena-delta">+{winner.points} đ</strong>
                    </RankFrame>
                  ))}
                </ol>
              ) : <p className="arena-empty">Chưa có đáp án đúng</p>}
            </ArenaPanel>
          ) : (
            <ArenaPanel className="arena-panel arena-comments">
              <div className="arena-panel-heading">
                <h2><MessageSquare size={16} aria-hidden="true" /> Bình luận TikTok</h2>
                <span className="astral-valid-badge">{Object.values(votes).reduce((total, count) => total + count, 0)} đáp án hợp lệ</span>
              </div>
              {displayComments.length ? (
                <VirtualizedFeed
                  items={displayComments}
                  itemHeight={44}
                  className="arena-list arena-comment-feed"
                  getKey={(comment) => comment.eventId}
                  renderItem={(comment) => {
                    const player = playersByUsername.get(comment.username?.replace(/^@/, ''));
                    return (
                      <div className="arena-feed-entry">
                        <UserAvatar src={comment.avatarUrl} name={comment.displayName} size="sm" />
                        <span className="tournament-comment-detail">
                          <b title={comment.displayName}>{comment.displayName}</b>
                          <span title={comment.commentText}>{comment.commentText}</span>
                        </span>
                        <small className="tournament-comment-score">
                          {player && <strong>{player.score.toLocaleString('vi-VN')} đ</strong>}
                          {comment.accepted && Boolean(comment.scoreAdded) ? <span className="arena-delta" data-negative={comment.scoreAdded! < 0}>{comment.scoreAdded! > 0 ? "+" : ""}{comment.scoreAdded} đ</span> :
                            comment.timestamp && <time dateTime={new Date(comment.timestamp).toISOString()}>{timeFormat.format(comment.timestamp)}</time>}
                        </small>
                      </div>
                    );
                  }}
                />
              ) : <p className="arena-empty">Đang chờ bình luận từ TikTok Live</p>}
            </ArenaPanel>
          )}
        </aside>
        <aside className="arena-live-rankings">
          <ArenaRanking title="Top 10 TikTok Live" players={participants} limit={10} />
        </aside>
      </main>

      <footer className="arena-footer">
        <span className="arena-live-note">
          <span className="astral-live-dot" /> VocabFlow Live Arena
        </span>
        <span className="arena-brand-tag">vocabflow.site</span>
      </footer>
    </div>
  );
}
