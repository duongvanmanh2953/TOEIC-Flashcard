import React, { useEffect, useRef, useState } from 'react';
import { Check, FastForward, X } from 'lucide-react';
import { ArenaPanel, AnswerFrame, QuestionStageFrame } from './AstralFrames';
import { BattleQuestionMap, type QuestionMapItem } from '@vocabflow/shared/src/components/arena/BattleQuestionMap';
import { UserAvatar } from '@vocabflow/shared/src/components/arena/UserAvatar';
import { ArenaExplanationCard } from './ArenaExplanationCard';
import {
  AnimatedScore,
  ArenaClock,
  ArenaHeader,
  ArenaPrompt,
  ArenaRanking,
  choiceText,
  OPTION_KEYS,
  type ArenaPlayer,
  type ArenaQuestion,
} from './ArenaStage';

interface ArenaBattleViewProps {
  gameMode?: string;
  roomTitle?: string;
  hostName?: string;
  onPause?: () => void;
  showLeaderboard?: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  history?: QuestionMapItem[];
  questionParts?: QuestionMapItem[];
  currentRound: number;
  totalRounds: number;
  question: ArenaQuestion;
  roundDurationSec: number;
  untimed?: boolean;
  seconds: number;
  resultSeconds?: number;
  closed: boolean;
  paused: boolean;
  uptimeSec?: number;
  latencyMs?: number;
  themeColor?: string;
  isMobile?: boolean;
  onToggleMobile?: () => void;
  onResume?: () => void;
  disabled: boolean;
  selectedOption: number | null;
  evaluation: { isCorrect: boolean; score: number } | null;
  skipped: boolean;
  submitted?: boolean;
  correctOptionIndex?: number;
  correctAnswer?: string;
  explanation?: string;
  players: ArenaPlayer[];
  myPlayer: ArenaPlayer | null;
  onSelectOption: (optionIndex: number) => void;
  onSubmitText: (text: string) => void;
  onSkipQuestion: () => void;
  onLeaveRoom: () => void;
  onEnd?: () => void;
  onAudio?: () => void;
}

export function ArenaBattleView({
  gameMode, roomTitle, soundEnabled, onToggleSound, history = [], questionParts = [],
  hostName,
  onPause,
  showLeaderboard = true,
  currentRound,
  totalRounds,
  question,
  roundDurationSec,
  untimed,
  seconds,
  resultSeconds,
  closed,
  disabled,
  selectedOption,
  evaluation,
  skipped,
  submitted,
  correctOptionIndex,
  correctAnswer,
  explanation,
  players,
  myPlayer,
  onSelectOption,
  onSubmitText,
  onSkipQuestion,
  onLeaveRoom,
  onEnd,
  onAudio,
  paused,
  onResume,
  uptimeSec,
  latencyMs,
  themeColor,
  isMobile,
  onToggleMobile,
}: ArenaBattleViewProps) {
  const [draft, setDraft] = useState('');
  const textInput = useRef<HTMLInputElement>(null);
  const choices = question.options ?? [];

  const isChecking = closed && (resultSeconds === undefined || resultSeconds > 5);
  const isRevealed = closed && !isChecking;

  useEffect(() => {
    textInput.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (disabled) return;
    const keydown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest('input, textarea, [contenteditable="true"]'))
      )
        return;

      if (
        event.code === 'Space' &&
        !(event.target instanceof HTMLElement && event.target.closest('button, a'))
      ) {
        event.preventDefault();
        onSkipQuestion();
        return;
      }

      const letterIndex = OPTION_KEYS.indexOf(event.key.toUpperCase());
      const index = letterIndex >= 0 ? letterIndex : ['1', '2', '3', '4'].indexOf(event.key);
      if (index >= 0 && choices[index]) {
        event.preventDefault();
        onSelectOption(index);
      }
    };

    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [choices, disabled, onSelectOption, onSkipQuestion]);

  const feedback = skipped
    ? 'Đã bỏ qua · 0 đ'
    : evaluation
    ? evaluation.isCorrect
      ? `Chính xác · +${evaluation.score} đ`
      : `Chưa đúng · ${evaluation.score} đ`
    : closed && selectedOption === null
    ? 'Vòng đã đóng'
    : submitted
    ? 'Đã gửi đáp án'
    : '';


  const ahead = players.find(
    (player) => myPlayer?.rank !== undefined && player.rank === myPlayer.rank - 1
  );

  return (
    <div
      className="arena-shell arena-battle tournament-gameplay"
      data-mode={gameMode}
      data-theme-color={themeColor}
      data-mobile={isMobile ? 'true' : undefined}
    >
      <ArenaHeader title={roomTitle} hostName={hostName} onPause={onPause} paused={paused} soundEnabled={soundEnabled} onToggleSound={onToggleSound}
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
        {/* Center Main Question Stage (flexible 1fr) */}
        <QuestionStageFrame className="arena-stage" aria-label="Câu hỏi" tabIndex={0}>
          <ArenaClock round={currentRound} total={totalRounds}
            seconds={closed ? isChecking ? (resultSeconds ?? 7) - 5 : resultSeconds ?? 5 : seconds}
            duration={closed ? isChecking ? 2 : 5 : roundDurationSec}
            untimed={untimed && !closed}
            label={
              paused ? 'Tạm dừng' : isChecking ? 'Đang kiểm tra kết quả' : closed ? (correctAnswer || correctOptionIndex != null ? 'Đáp án chính xác' : 'Đã khóa đáp án') : 'Đang nhận đáp án'
            }
          />

          <ArenaPrompt question={question} onAudio={onAudio} />

          {isChecking ? (
            <div className="arena-checking" role="status" aria-live="polite">
              <span className="arena-checking-scan" aria-hidden="true" />
              <strong>ĐANG KIỂM TRA KẾT QUẢ...</strong>
              <span>Đối chiếu câu trả lời của các đấu thủ</span>
            </div>
          ) : choices.length ? (
            <div className="arena-choices" role="group" aria-label="Chọn đáp án">
              {choices.map((option, index) => {
                const selected = selectedOption === index;
                const correct =
                  correctOptionIndex === index || (selected && evaluation?.isCorrect);
                const wrong = selected && evaluation && !evaluation.isCorrect;
                return (
                  <AnswerFrame
                    state={
                      correct ? 'correct' : wrong ? 'wrong' : selected ? 'selected' : undefined
                    }
                    key={index}
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => onSelectOption(index)}
                  >
                    <span className="arena-key">{OPTION_KEYS[index]}</span>
                    <span className="arena-option-text">{choiceText(option)}</span>
                    {correct && <Check className="arena-option-icon correct" size={20} aria-label="Đúng" />}
                    {wrong && <X className="arena-option-icon wrong" size={20} aria-label="Sai" />}
                  </AnswerFrame>
                );
              })}
            </div>
          ) : (
            <form
              className="arena-entry"
              onSubmit={(event) => {
                event.preventDefault();
                if (!disabled && draft.trim()) onSubmitText(draft.trim());
              }}
            >
              <input
                ref={textInput}
                aria-label="Đáp án"
                placeholder="Nhập đáp án..."
                maxLength={256}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                disabled={disabled}
              />
              <button className="arena-button arena-primary" disabled={disabled || !draft.trim()}>
                Gửi
              </button>
            </form>
          )}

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

          <div className="arena-actions">
            <div
              role="status"
              className="arena-feedback"
              data-correct={evaluation?.isCorrect}
            >
              {feedback && <strong key={feedback} className="arena-delta">{feedback}</strong>}
            </div>

            {onResume ? (
              <button className="arena-button arena-resume-btn" type="button" onClick={onResume}>
                Tiếp tục
              </button>
            ) : (
              <button
                className="arena-button arena-skip-btn"
                type="button"
                onClick={onSkipQuestion}
                disabled={disabled}
              >
                <FastForward size={16} /> Bỏ qua
              </button>
            )}
          </div>
        </QuestionStageFrame>

        <aside className="tournament-battle-rail">
        {/* Personal score rail */}
        <div className="tournament-personal">
          {myPlayer && (
            <ArenaPanel className="arena-personal" aria-label="Kết quả của bạn">
              <div className="astral-combat-heading">
                <UserAvatar name={myPlayer.displayName} src={myPlayer.avatar} gender={myPlayer.gender} ageGroup={myPlayer.avatarAge} size="sm" />
                <b className="astral-combat-name" title={myPlayer.displayName}>
                  {myPlayer.displayName}
                </b>
              </div>

              <div className="astral-combat-stats">
                <div className="astral-stat-box">
                  <span className="astral-stat-label">Điểm số</span>
                  <strong className="astral-stat-value">
                    <AnimatedScore value={myPlayer.score} />
                    <small> đ</small>
                  </strong>
                </div>

                <div className="astral-stat-box">
                  <span className="astral-stat-label">Thứ hạng</span>
                  <strong className="astral-stat-value arena-delta" key={myPlayer.rank}>
                    {myPlayer.rank !== undefined ? `#${myPlayer.rank}` : '—'}
                  </strong>
                </div>
              </div>

              <div className="tournament-personal-detail">
                {myPlayer.correctCount != null && <span>{myPlayer.correctCount} đúng</span>}
                {evaluation && <span>{evaluation.score > 0 ? "+" : ""}{evaluation.score} đ câu này</span>}
              </div>
              {ahead && (
                <div className="astral-gap-box">
                  <small className="astral-gap">
                    Cách hạng {ahead.rank}: <b>+{Math.max(0, ahead.score - myPlayer.score)} đ</b>
                  </small>
                </div>
              )}
            </ArenaPanel>
          )}
        </div>

          {showLeaderboard
            ? <ArenaRanking title="Bảng xếp hạng" players={players} limit={10} />
            : <section className="tournament-question-map arena-battle-players" aria-label="Người chơi">
                <h2>Người chơi ({players.length})</h2>
                <ul className="arena-list">{players.map(player => (
                  <li key={player.userId} className="quiz-roster-row">
                    <UserAvatar name={player.displayName} src={player.avatar} gender={player.gender} ageGroup={player.avatarAge} size="sm" />
                    <span>{player.displayName}</span>
                  </li>
                ))}</ul>
              </section>}
          <section className="tournament-question-map" aria-label="Question Map">
            <h2>Tiến độ câu hỏi</h2>
            <BattleQuestionMap totalRounds={totalRounds} currentRound={currentRound}
              compact parts={questionParts} history={history.filter(item => !isChecking || item.round !== currentRound)} />
          </section>
        </aside>
      </main>

      <footer className="arena-footer">
        <span className="arena-shortcuts">
          {choices.length
            ? 'A–D / 1–4 chọn đáp án · Space bỏ qua'
            : 'Enter gửi đáp án'}
        </span>
        <span className="arena-brand-tag">vocabflow.site</span>
      </footer>
    </div>
  );
}
