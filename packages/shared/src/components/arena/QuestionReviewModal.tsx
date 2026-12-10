import React, { useState } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react';
import { BattleQuestionMap, type QuestionMapItem } from './BattleQuestionMap';
import { TournamentResultDialog } from './TournamentResultDialog';

export interface ReviewQuestionItem extends QuestionMapItem {
  prompt: string;
  options?: string[];
  imageUrl?: string;
  targetWord?: string;
  correctOptionIndex?: number;
  correctAnswer?: string;
  explanation?: string;
  responseTimeMs?: number;
  examDurationMs?: number;
  speedBonus?: number;
}

export interface QuestionReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  history?: ReviewQuestionItem[];
  totalRounds?: number;
  initialRound?: number;
}

export const ANSWER_LETTERS = ['A', 'B', 'C', 'D'];

export function reviewStatus(item: QuestionMapItem) {
  if (item.skipped || item.isCorrect == null) return 'unanswered';
  return item.isCorrect ? 'correct' : 'wrong';
}

export const reviewStatusLabel = { correct:'Đúng', wrong:'Sai', unanswered:'Chưa trả lời' };

function ReviewContent({ history, totalRounds, initialRound, onClose }: Required<Omit<QuestionReviewModalProps, 'isOpen'>>) {
  const [selected, setSelected] = useState(initialRound);
  const item = history.find(question => question.round === selected);
  const status = item && (item.skipped != null || item.isCorrect != null) ? reviewStatus(item) : undefined;
  const change = (offset: number) => setSelected(current => Math.min(totalRounds, Math.max(1, current + offset)));

  return (
    <TournamentResultDialog variant="review" title="Xem lại đáp án" onClose={onClose}>
      <div className="tournament-review-layout" onKeyDown={event => {
        if (event.key === 'ArrowLeft') change(-1);
        if (event.key === 'ArrowRight') change(1);
      }}>
        <aside><h3>Question Map</h3>
          <BattleQuestionMap totalRounds={totalRounds} selectedRound={selected} interactive onSelectRound={setSelected} history={history} />
        </aside>
        <section className="tournament-review-detail" aria-label="Chi tiết câu hỏi">
          <div className="tournament-review-meta">
            <strong>Câu {String(selected).padStart(2, '0')} / {totalRounds}</strong>
            {item?.part != null && <span>{/^part\b|^phần\b/i.test(String(item.part)) ? item.part : `Part ${item.part}`}</span>}
            {status && <b data-state={status}>{reviewStatusLabel[status]}</b>}
            {item?.scoreEarned != null && <b>{item.scoreEarned} đ</b>}
            {item?.responseTimeMs != null && !item.skipped && <span><Clock3 size={14} /> {(item.responseTimeMs / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} giây</span>}
            {item?.speedBonus != null && item.speedBonus > 0 && <span>+{item.speedBonus} đ tốc độ</span>}
          </div>
          {item ? <>
            <h3>{item.prompt}</h3>
            {item.imageUrl && <img className="tournament-review-image" src={item.imageUrl} alt="Hình minh họa câu hỏi" />}
            {item.options?.length ? (
              <ol className="tournament-review-options">
                {item.options.map((option, index) => {
                  const chosen = item.selectedOptionIndex === index;
                  const correct = item.correctOptionIndex === index;
                  return <li key={index} data-state={correct ? 'correct' : chosen ? 'wrong' : undefined}>
                    <b>{ANSWER_LETTERS[index] ?? index + 1}</b>
                    <span>{option.replace(/^[ABCD][.):]\s*/i, '')}</span>
                    {(chosen || correct) && <small>{correct ? <Check size={14} /> : <X size={14} />}{correct ? 'Đáp án đúng' : 'Bạn chọn'}{chosen && correct ? ' · Bạn chọn' : ''}</small>}
                  </li>;
                })}
              </ol>
            ) : (
              <dl className="tournament-review-text-answer">
                {item.selectedText && !item.skipped && <div><dt>Bạn trả lời</dt><dd data-state={status}>{item.selectedText}</dd></div>}
                {item.correctAnswer && <div><dt>Đáp án đúng</dt><dd data-state="correct">{item.correctAnswer}</dd></div>}
              </dl>
            )}
            {item.explanation && <section className="tournament-review-explanation">
              <h4><BookOpen size={16} /> Giải thích</h4><p>{item.explanation}</p>
            </section>}
          </> : <p className="tournament-result-empty">Chưa có dữ liệu cho câu này.</p>}
          <footer className="tournament-review-footer">
            <button type="button" disabled={selected <= 1} onClick={() => change(-1)}><ChevronLeft size={17} /> Câu trước</button>
            <button type="button" disabled={selected >= totalRounds} onClick={() => change(1)}>Câu sau <ChevronRight size={17} /></button>
          </footer>
        </section>
      </div>
    </TournamentResultDialog>
  );
}

export function QuestionReviewModal({ isOpen, onClose, history = [], totalRounds = history.length, initialRound = 1 }: QuestionReviewModalProps) {
  if (!isOpen) return null;
  return <ReviewContent onClose={onClose} history={history} totalRounds={totalRounds} initialRound={initialRound} />;
}
