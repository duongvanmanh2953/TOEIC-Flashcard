import React from 'react';
import { ArrowRight, Check, CircleAlert } from 'lucide-react';
import { UserAvatar } from './UserAvatar';
import { ANSWER_LETTERS, reviewStatus, reviewStatusLabel, type ReviewQuestionItem } from './QuestionReviewModal';
import { TournamentResultDialog } from './TournamentResultDialog';

export type ReconciliationQuestionItem = ReviewQuestionItem;

export interface ScoreReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReview?: () => void;
  matchTitle?: string;
  playerName?: string;
  playerAvatar?: string;
  totalScore?: number;
  history?: ReconciliationQuestionItem[];
  totalRounds?: number;
  finishedAt?: number;
}

const scoreFormat = new Intl.NumberFormat('vi-VN');
const formatPoints = (score?: number) => score == null ? '—' : `${scoreFormat.format(score)} đ`;

export function ScoreReconciliationModal({
  isOpen, onClose, onOpenReview, matchTitle, playerName, playerAvatar, totalScore, history = [], totalRounds = history.length, finishedAt,
}: ScoreReconciliationModalProps) {
  if (!isOpen) return null;
  const counts = { correct: 0, wrong: 0, unanswered: 0 };
  for (const item of history) counts[reviewStatus(item)]++;
  const subtotal = history.reduce((sum, item) => sum + (item.scoreEarned ?? 0), 0);
  const bonus = history.some(item => item.speedBonus != null)
    ? history.reduce((sum, item) => sum + (item.speedBonus ?? 0), 0) : undefined;
  const complete = totalRounds > 0 && history.length === totalRounds && history.every(item => reviewStatus(item) === 'unanswered' || item.scoreEarned != null);
  const verified = complete && totalScore != null ? subtotal === totalScore : undefined;

  return <TournamentResultDialog variant="reconciliation" title="Score Reconciliation" onClose={onClose}>
    <div className="tournament-recon-body">
      <div className="tournament-recon-player">
        {playerName && <UserAvatar name={playerName} src={playerAvatar} size="md" />}
        <div><h3>{matchTitle || 'Kết quả trận đấu'}</h3><p>{[playerName, finishedAt ? new Date(finishedAt).toLocaleString('vi-VN') : undefined].filter(Boolean).join(' · ')}</p></div>
      </div>
      <dl className="tournament-recon-metrics">
        <div><dt>Tổng điểm</dt><dd>{formatPoints(totalScore)}</dd></div>
        <div data-state="correct"><dt>Đúng</dt><dd>{counts.correct}</dd></div>
        <div data-state="wrong"><dt>Sai</dt><dd>{counts.wrong}</dd></div>
        <div><dt>Chưa trả lời</dt><dd>{counts.unanswered}</dd></div>
        {bonus != null && <div><dt>Thưởng tốc độ</dt><dd>{formatPoints(bonus)}</dd></div>}
      </dl>
      <div className="tournament-recon-list" tabIndex={0} aria-label="Chi tiết điểm từng câu" role="region">
        {history.length > 0 ? (
          <table>
            <thead><tr><th scope="col">Câu hỏi</th><th scope="col">Bạn chọn</th><th scope="col">Đáp án đúng</th><th scope="col">Kết quả</th><th scope="col">Thời gian</th><th scope="col">Điểm</th></tr></thead>
            <tbody>{history.map(item => {
              const status = reviewStatus(item);
              return <tr key={item.round}>
                <th scope="row"><b>{String(item.round).padStart(2, '0')}</b><span title={item.prompt}>{item.prompt}</span></th>
                <td data-label="Bạn chọn">{status === 'unanswered' ? '—' : item.selectedOptionIndex != null ? ANSWER_LETTERS[item.selectedOptionIndex] : item.selectedText || '—'}</td>
                <td data-label="Đáp án đúng">{item.correctOptionIndex != null ? ANSWER_LETTERS[item.correctOptionIndex] : item.correctAnswer || '—'}</td>
                <td data-label="Kết quả" data-state={status}>{reviewStatusLabel[status]}</td>
                <td data-label="Thời gian">{item.responseTimeMs != null && !item.skipped ? `${(item.responseTimeMs / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} s` : '—'}</td>
                <td data-label="Điểm">{formatPoints(item.scoreEarned)}</td>
              </tr>;
            })}</tbody>
          </table>
        ) : <p className="tournament-result-empty">Chưa có dữ liệu điểm theo câu.</p>}
      </div>
    </div>
    <footer className="tournament-recon-footer">
      <div className="tournament-recon-verdict" data-verified={verified}>
        {verified === true && <Check size={18} />}
        {verified === false && <CircleAlert size={18} />}
        <div><strong>{verified === true ? 'Tổng điểm khớp với kết quả trận' : verified === false ? 'Tổng điểm có chênh lệch' : 'Chưa đủ dữ liệu để đối soát'}</strong>
          <p>Điểm theo câu {formatPoints(history.length ? subtotal : undefined)} · Điểm trận {formatPoints(totalScore)}</p></div>
      </div>
      <div><button type="button" onClick={onClose}>Đóng</button>
        {onOpenReview && <button type="button" className="tournament-result-primary" onClick={onOpenReview}>Xem lại đáp án <ArrowRight size={16} /></button>}
      </div>
    </footer>
  </TournamentResultDialog>;
}
