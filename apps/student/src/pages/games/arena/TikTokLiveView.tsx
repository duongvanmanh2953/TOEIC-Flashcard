import React from 'react';
import {
  ArenaPanel,
  AnswerFrame,
  QuestionStageFrame,
} from './AstralFrames';
import { ArenaExplanationCard } from './ArenaExplanationCard';
import { MessageSquare } from 'lucide-react';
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
import { HonorsPodium } from '@vocabflow/shared/src/components/arena/HonorsPodium';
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
  totalReceivedComments?: number;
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

export function livePhase(phase?: LiveDisplayPhase) {
  return phase ?? 'comments';
}

export function TikTokLiveView({
  gameMode, roomTitle, soundEnabled, onToggleSound, audience, totalReceivedComments, tiktokConnected, onSettings,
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

  const isRevealed = phase === 'reveal' || phase === 'chart' || phase === 'ranking';
  const showPodium = phase === 'ranking';
  const podiumPlayers = participants.map((player, index) => ({ ...player, rank: player.rank ?? index + 1 }));

  // Incoming comments are newest-first; show the newest at the bottom.
  const displayComments = [...comments].reverse();
  const awardedWinners = winners.filter(winner => winner.points > 0).slice(0, 3).map(winner => ({
    ...winner, avatar: winner.avatarUrl,
  }));
  const rankById = new Map(podiumPlayers.map(player => [player.userId, player.rank]));
  const playersByUsername = new Map(participants.filter(player => player.username).map(player => [player.username?.replace(/^@/, '').toLowerCase(), player]));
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
        live title={roomTitle} hostName={hostName} onPause={onPause} paused={paused} audience={audience} tiktokConnected={tiktokConnected} receivedComments={totalReceivedComments ?? comments.length}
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
              : phase === 'chart' ? 'Tỷ lệ bình luận' : phase === 'ranking' ? 'Vinh danh câu này' : 'Đang nhận đáp án'}
          />

          {phase === 'ranking' && (
            <section className="live-round-honors honors-room" aria-label={`Top cộng điểm câu ${currentRound}`}>
              <div className="live-ranking-intro">
                <span>KẾT QUẢ SAU CÂU {currentRound} / {totalRounds}</span>
                <h2>Top phản xạ</h2>
                <p>{currentRound < totalRounds ? 'Đã cộng điểm · Sẵn sàng câu tiếp theo' : 'Đã cộng điểm · Chuẩn bị tổng kết trận'}</p>
              </div>
              <HonorsPodium players={awardedWinners} label="Top 3 được cộng điểm"
                scoreLabel={player => `+${player.points.toLocaleString('vi-VN')} điểm`} />
            </section>
          )}

          {phase !== 'ranking' && <div className="tournament-question-content">
            <ArenaPrompt question={question} onAudio={onAudio} />
          </div>}

          {!showPodium && choices.length > 0 ? (
            <ol className="arena-choices">
              {choices.map((option, index) => (
                <AnswerFrame
                  passive
                  state={isRevealed && index === correctOptionIndex ? 'correct' : undefined}
                  key={index}
                >
                  <span className="arena-key">{OPTION_KEYS[index]}</span>
                  <span className="arena-option-text">{choiceText(option)}</span>
                </AnswerFrame>
              ))}
            </ol>
          ) : null}

          {isRevealed && !showPodium && (correctOptionIndex !== undefined || correctAnswer || explanation) && (
            <div className="live-answer-reveal w-full my-2 animate-fade-in">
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
          <ArenaPanel className="arena-panel arena-comments live-desktop-comments">
            <div className="arena-panel-heading"><h2><MessageSquare size={16} aria-hidden="true" /> Bình luận TikTok</h2></div>
            {displayComments.length ? (
              <VirtualizedFeed items={displayComments} itemHeight={72} className="arena-list arena-comment-feed"
                getKey={comment => comment.eventId}
                renderItem={comment => {
                  const player = playersByUsername.get(comment.username?.replace(/^@/, '').toLowerCase());
                  const rank = rankById.get(player?.userId ?? '') ?? player?.rank;
                  return (
                    <div className="arena-feed-entry">
                      <span className="tournament-comment-detail">
                        <b title={comment.displayName}>{rank && rank <= 3 ? <span className="live-comment-medal" aria-label={`Top ${rank}`}><ArenaPlace rank={rank} /></span> : null}{comment.displayName}</b>
                        <span title={comment.commentText}>{comment.commentText}</span>
                      </span>
                    </div>
                  );
                }} />
            ) : <p className="arena-empty">Đang chờ bình luận từ TikTok Live</p>}
          </ArenaPanel>
          <AnswerDistributionChart {...chartProps} questionId={question.id}
            vertical={Boolean(choices.length)} className="live-desktop-chart" />
        </aside>
        <aside className="arena-live-rankings" aria-label="Bảng xếp hạng phiên Live">
          <ArenaRanking title="Top 10 tích lũy" players={podiumPlayers.map(player => ({ ...player, username: undefined }))} limit={10} />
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
