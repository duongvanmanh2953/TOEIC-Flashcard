import React, { useEffect, useState } from 'react';
import { VocabFlowLogo } from '../VocabFlowLogo';
import './quiz-arena.css';

export interface QuizExamSnapshot {
  deadlineAt: number | null;
  paused?: boolean;
  questions: Array<{ id: string; prompt: string; options?: string[]; imageUrl?: string; audioUrl?: string }>;
  answers: Record<number, string>;
  submitted: boolean;
}

export interface QuizPlayerReview {
  durationMs: number;
  items: Array<{
    round: number;
    prompt: string;
    options: string[];
    selectedOptionIndex: number | null;
    selectedText?: string;
    correctOptionIndex?: number;
    correctAnswer?: string;
    isCorrect: boolean;
    scoreEarned: number;
    explanation?: string;
  }>;
}

const letters = ['A', 'B', 'C', 'D'];

export function QuizExamScreen({
  title, exam, deadline, connected, onAnswer, onSubmit, onLeave, onEnd, onPause, showPalette, allowFlag, allowEarlySubmit,
}: {
  title: string;
  exam?: QuizExamSnapshot;
  deadline: number | null;
  connected: boolean;
  onAnswer: (index: number, answer: string) => Promise<void>;
  onSubmit: () => Promise<void>;
  onLeave: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  showPalette: boolean;
  allowFlag: boolean;
  allowEarlySubmit: boolean;
}) {
  const remaining = () => deadline == null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(remaining);
  const [index, setIndex] = useState(0);
  const [flags, setFlags] = useState<Record<number, boolean>>({});
  const [answers, setAnswers] = useState(exam?.answers ?? {});
  const [submitted, setSubmitted] = useState(exam?.submitted ?? false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const question = exam?.questions[index];
  const total = exam?.questions.length ?? 0;

  useEffect(() => {
    const tick = () => setSeconds(remaining());
    tick();
    if (exam?.paused || deadline == null) return;
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [deadline, exam?.paused]);

  useEffect(() => {
    if (exam) {
      setAnswers(exam.answers);
      setSubmitted(exam.submitted);
    }
  }, [exam]);

  useEffect(() => { setText(answers[index] ?? ''); }, [answers, index]);

  const disabled = pending || !connected || Boolean(exam?.paused) || seconds === 0 || submitted;
  const canSubmit = allowEarlySubmit || Object.keys(answers).length === total;
  const commit = async (action: () => Promise<void>) => {
    setError('');
    setPending(true);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Không thể lưu bài thi.');
    } finally {
      setPending(false);
    }
  };

  const save = (answer: string) => commit(async () => {
    await onAnswer(index, answer);
    setAnswers(current => {
      const next = { ...current };
      if (answer.trim()) next[index] = answer.trim();
      else delete next[index];
      return next;
    });
  });

  return (
    <div className="quiz-arena qa-exam-screen" data-mode="battle">
      <header className="qa-exam-header">
        <VocabFlowLogo size="sm" alt="VocabFlow AI" />
        <h1>{title}</h1>
        {seconds !== null && <time>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</time>}
        {onPause && <button type="button" onClick={onPause}>{exam?.paused ? 'Tiếp tục' : 'Tạm dừng'}</button>}
        {onEnd && <button type="button" onClick={onEnd}>Kết thúc bài thi</button>}
        <button type="button" onClick={onLeave}>Thoát</button>
      </header>
      {exam?.paused && <p role="status" className="qa-exam-notice">Bài thi đang tạm dừng.</p>}
      {!connected && <p role="status" className="qa-exam-notice">Mất kết nối. Đang kết nối lại…</p>}
      {(!question || submitted || seconds === 0) ? (
        <section className="qa-exam-wait" role="status">
          <h2>{submitted ? 'Đã nộp bài' : seconds === 0 ? 'Đã hết giờ' : 'Bài kiểm tra đang diễn ra'}</h2>
          <p>Kết quả sẽ xuất hiện khi phòng kết thúc bài kiểm tra.</p>
        </section>
      ) : (
        <main className="qa-exam-workspace">
          <section className="qa-exam-question">
            <p>Câu {index + 1} / {total}</p>
            <h2>{question.prompt}</h2>
            {question.imageUrl && <img src={question.imageUrl} alt="Ảnh minh họa câu hỏi" />}
            {question.audioUrl && <audio src={question.audioUrl} controls preload="none" />}
            {question.options?.length ? (
              <div className="qa-exam-answers">
                {question.options.map((option, i) => (
                  <button key={i} type="button" disabled={disabled} aria-pressed={answers[index] === letters[i]}
                    onClick={() => void save(letters[i])}>
                    <b>{letters[i]}</b> {option.replace(/^[ABCD][.):]\s*/i, '')}
                  </button>
                ))}
              </div>
            ) : (
              <form className="qa-exam-text" onSubmit={event => { event.preventDefault(); void save(text); }}>
                <label>Câu trả lời<input value={text} disabled={disabled} maxLength={256} onChange={event => setText(event.target.value)} /></label>
                <button disabled={disabled || text === (answers[index] ?? '')}>Lưu câu trả lời</button>
              </form>
            )}
            <div className="qa-exam-actions">
              <button type="button" disabled={pending || index === 0} onClick={() => setIndex(index - 1)}>Câu trước</button>
              <button type="button" disabled={pending || index + 1 >= total} onClick={() => setIndex(index + 1)}>Câu sau</button>
              {allowFlag && <button type="button" aria-pressed={Boolean(flags[index])}
                onClick={() => setFlags(current => ({ ...current, [index]: !current[index] }))}>Đánh dấu</button>}
            </div>
            {error && <p role="alert">{error}</p>}
          </section>
          <aside className="qa-exam-overview">
            <h2>Tiến độ bài thi</h2>
            <p>{Object.keys(answers).length} / {total} câu đã lưu</p>
            {showPalette && <div className="qa-exam-palette-grid">
              {exam?.questions.map((item, i) => <button key={item.id} type="button" aria-current={i === index ? 'step' : undefined}
                aria-label={`Câu ${i + 1}${answers[i] ? ', đã lưu' : ''}${flags[i] ? ', đánh dấu' : ''}`}
                data-answered={Boolean(answers[i])} disabled={pending} onClick={() => setIndex(i)}>{i + 1}{flags[i] ? '*' : ''}</button>)}
            </div>}
            {confirming ? (
              <div className="qa-exam-actions" role="group" aria-label="Xác nhận nộp bài">
                <button type="button" disabled={disabled} onClick={() => void commit(async () => {
                  await onSubmit();
                  setSubmitted(true);
                })}>Xác nhận nộp</button>
                <button type="button" onClick={() => setConfirming(false)}>Làm tiếp</button>
              </div>
            ) : <button type="button" className="qa-primary" disabled={disabled || !canSubmit} onClick={() => setConfirming(true)}>Nộp bài</button>}
            {!canSubmit && <p>Trả lời đủ {total} câu để nộp bài.</p>}
          </aside>
        </main>
      )}
    </div>
  );
}
