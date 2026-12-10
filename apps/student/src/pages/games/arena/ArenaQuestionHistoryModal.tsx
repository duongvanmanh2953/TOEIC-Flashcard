import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  Sparkles,
  BookOpen,
  ArrowRight,
  Filter,
} from 'lucide-react';

export interface AnsweredQuestionItem {
  round: number;
  part?: string | number;
  questionId?: string;
  prompt: string;
  options?: string[];
  targetWord?: string;
  selectedOptionIndex?: number | null;
  selectedText?: string;
  correctOptionIndex?: number;
  correctAnswer?: string;
  isCorrect?: boolean;
  skipped?: boolean;
  scoreEarned?: number;
  explanation?: string;
}

interface ArenaQuestionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: AnsweredQuestionItem[];
  totalRounds: number;
  currentRound: number;
}

export const ArenaQuestionHistoryModal: React.FC<ArenaQuestionHistoryModalProps> = ({
  isOpen,
  onClose,
  history = [],
  totalRounds,
  currentRound,
}) => {
  const [filter, setFilter] = useState<'all' | 'correct' | 'wrong' | 'skipped'>('all');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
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

  const filteredHistory = history.filter((item) => {
    if (filter === 'correct') return item.isCorrect;
    if (filter === 'wrong') return !item.isCorrect && !item.skipped && item.selectedOptionIndex !== null;
    if (filter === 'skipped') return item.skipped || item.selectedOptionIndex === null;
    return true;
  });
  const partGroups = Array.from(new Set(history.map((item) => item.part ?? 'Câu hỏi'))).map((part) => ({
    part,
    items: history.filter((item) => (item.part ?? 'Câu hỏi') === part),
  }));
  const recordedRounds = new Set(history.map((item) => item.round));
  const unrecordedRounds = Array.from({ length: totalRounds }, (_, index) => index + 1).filter((round) => !recordedRounds.has(round));
  if (unrecordedRounds.length && !partGroups.some((group) => group.part === 'Câu hỏi')) partGroups.push({ part: 'Câu hỏi', items: [] });

  const getOptionLetter = (idx?: number | null): string => {
    if (idx === undefined || idx === null || idx < 0) return '';
    return ['A', 'B', 'C', 'D'][idx] || '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Danh sách câu đã trả lời"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-xl bg-[#0c1426]/95 backdrop-blur-2xl border border-white/10 shadow-[0_24px_70px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.15)] overflow-hidden text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#111c34]/80 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center shadow-inner">
              <Award className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white tracking-wide flex items-center gap-2">
                <span>Lịch Sử Câu Hỏi Đấu Trường</span>
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 text-[11px] font-mono font-bold">
                  {history.length}/{totalRounds} câu
                </span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Chi tiết câu trả lời, độ chính xác và đáp án chuẩn từng vòng đấu
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white border border-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <section className="arena-review-map" aria-label="Tiến độ câu hỏi">
          <h3>Question map <span>{history.length} câu đã ghi nhận</span></h3>
          {partGroups.map((group) => <div className="arena-review-part" key={String(group.part)}>
          <h4>{typeof group.part === 'number' ? `PART ${group.part}` : String(group.part)}</h4>
          <div className="arena-review-map-grid">
            {group.items.map((item) => {
              const skipped = item.skipped || item.selectedOptionIndex === null;
              const state = item.isCorrect ? 'correct' : skipped ? 'unanswered' : 'wrong';
              return <button key={item.round} type="button" data-state={state} aria-label={`Câu ${item.round}: ${item.isCorrect ? 'đúng' : skipped ? 'chưa trả lời' : 'sai'}`} onClick={() => document.getElementById(`arena-review-${item.round}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{String(item.round).padStart(2, '0')}</button>;
            })}
            {String(group.part) === 'Câu hỏi' && unrecordedRounds.map((round) => <button key={`unrecorded-${round}`} type="button" data-state="unanswered" aria-label={`Câu ${round}: chưa có dữ liệu trả lời`} disabled>{String(round).padStart(2, '0')}</button>)}
          </div>
          </div>)}
          <div className="arena-review-legend"><span>Đúng</span><span>Sai</span><span>Chưa trả lời</span></div>
        </section>

        {/* Quick Stats Summary Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 p-3 sm:px-5 bg-slate-950/40 border-b border-white/5 shrink-0 text-center">
          <div className="p-2 rounded-xl bg-[#141e34]/70 border border-white/5">
            <span className="text-[10px] uppercase font-bold text-slate-400 block">Đã làm</span>
            <strong className="text-sm sm:text-base font-black text-white font-mono">
              {history.length}
              <small className="text-slate-500 text-[10px] ml-0.5">/{totalRounds}</small>
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-emerald-950/30 border border-emerald-500/30 shadow-[0_0_12px_rgba(53,214,160,0.1)]">
            <span className="text-[10px] uppercase font-bold text-emerald-400 block">Đúng</span>
            <strong className="text-sm sm:text-base font-black text-emerald-300 font-mono">
              {correctCount}
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-rose-950/30 border border-rose-500/30 shadow-[0_0_12px_rgba(255,103,123,0.1)]">
            <span className="text-[10px] uppercase font-bold text-rose-400 block">Sai</span>
            <strong className="text-sm sm:text-base font-black text-rose-300 font-mono">
              {wrongCount}
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-indigo-950/30 border border-indigo-500/30">
            <span className="text-[10px] uppercase font-bold text-indigo-400 block">Tỉ lệ đúng</span>
            <strong className="text-sm sm:text-base font-black text-indigo-300 font-mono">
              {accuracy}%
            </strong>
          </div>
          <div className="p-2 rounded-xl bg-amber-950/30 border border-amber-500/30">
            <span className="text-[10px] font-bold text-amber-300 block">ĐIỂM ĐÃ GHI</span>
            <strong className="text-sm sm:text-base font-black text-amber-200 tabular-nums">{earnedScore.toLocaleString('vi-VN')}</strong>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="px-4 py-2 bg-[#090f1d] border-b border-white/5 flex items-center gap-1.5 overflow-x-auto shrink-0 text-xs">
          <Filter size={13} className="text-slate-400 mr-1 shrink-0" />
          {[
            { id: 'all', label: `Tất cả (${history.length})` },
            { id: 'correct', label: `Đúng (${correctCount})` },
            { id: 'wrong', label: `Sai (${wrongCount})` },
            { id: 'skipped', label: `Bỏ qua (${skippedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as any)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0 ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Question List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3 custom-scrollbar min-h-0">
          {filteredHistory.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center mx-auto">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-300">
                {history.length === 0
                  ? 'Chưa có câu hỏi nào được trả lời'
                  : 'Không có câu hỏi nào khớp bộ lọc'}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {history.length === 0
                  ? 'Khi bắt đầu vòng đấu và đưa ra câu trả lời, tiến độ câu hỏi và kết quả kiểm định sẽ lập tức hiển thị tại đây.'
                  : 'Hãy chọn bộ lọc "Tất cả" để xem toàn bộ danh sách câu hỏi trong trận.'}
              </p>
            </div>
          ) : (
            filteredHistory.map((item) => {
              const userOptLetter = getOptionLetter(item.selectedOptionIndex);
              const correctOptLetter = getOptionLetter(item.correctOptionIndex);

              return (
                <div
                  key={item.round}
                  id={`arena-review-${item.round}`}
                  className={`p-3.5 sm:p-4 rounded-lg border transition-all ${
                    item.isCorrect
                      ? 'bg-[#0f2420]/80 border-emerald-500/40 shadow-[0_4px_20px_rgba(53,214,160,0.08)]'
                      : item.skipped || item.selectedOptionIndex === null
                      ? 'bg-[#221c16]/80 border-amber-500/40'
                      : 'bg-[#25151c]/80 border-rose-500/40 shadow-[0_4px_20px_rgba(255,103,123,0.08)]'
                  }`}
                >
                  {/* Question Card Header */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-lg bg-white/10 text-white font-mono font-black text-xs">
                        Câu {item.round}
                      </span>
                      {item.targetWord && (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold">
                          {item.targetWord}
                        </span>
                      )}
                    </div>

                    {/* Result Status Badge */}
                    <div>
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold shadow-xs">
                          <CheckCircle2 size={12} className="stroke-[2.5]" />
                          <span>Chính xác {item.scoreEarned ? `(+${item.scoreEarned}đ)` : ''}</span>
                        </span>
                      ) : item.skipped || item.selectedOptionIndex === null ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                          <HelpCircle size={12} />
                          <span>Đã bỏ qua</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[11px] font-bold">
                          <XCircle size={12} className="stroke-[2.5]" />
                          <span>Chưa chính xác (0đ)</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Prompt Text */}
                  <p className="text-xs sm:text-sm font-bold text-slate-100 mb-3 leading-relaxed">
                    {item.prompt}
                  </p>

                  {/* Side-by-side Answer Summary */}
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    {/* User's Choice */}
                    <div
                      className={`p-2.5 rounded-xl border flex flex-col gap-0.5 ${
                        item.isCorrect
                          ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200'
                          : item.skipped || item.selectedOptionIndex === null
                          ? 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                          : 'bg-rose-950/40 border-rose-500/30 text-rose-200'
                      }`}
                    >
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                        Bạn đã chọn:
                      </span>
                      <strong className="font-extrabold flex items-center gap-1.5 truncate">
                        {userOptLetter && <span className="font-mono text-white px-1.5 py-0.5 rounded bg-white/10">{userOptLetter}</span>}
                        <span className="truncate">
                          {item.selectedText || (item.skipped || item.selectedOptionIndex === null ? 'Không trả lời / Bỏ qua' : '—')}
                        </span>
                      </strong>
                    </div>

                    {/* Correct Choice */}
                    <div className="p-2.5 rounded-xl bg-emerald-950/50 border border-emerald-500/50 text-emerald-100 flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                        Đáp án chuẩn:
                      </span>
                      <strong className="font-extrabold flex items-center gap-1.5 text-white truncate">
                        {correctOptLetter && <span className="font-mono text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/30">{correctOptLetter}</span>}
                        <span className="truncate">
                          {item.correctAnswer || (item.options && item.correctOptionIndex !== undefined ? item.options[item.correctOptionIndex] : 'Đang cập nhật')}
                        </span>
                      </strong>
                    </div>
                  </div>

                  {/* Explanation card snippet */}
                  {item.explanation && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-900/80 border border-white/5 text-[11px] text-slate-300 flex items-start gap-2">
                      <Sparkles size={13} className="text-indigo-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <strong className="text-indigo-300 block mb-0.5 font-bold">Giải thích:</strong>
                        <p className="leading-snug text-slate-300">{item.explanation}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 sm:px-5 bg-[#111c34]/90 border-t border-white/10 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span className="font-medium">
            Đang ở vòng <b>{currentRound}</b> / {totalRounds}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition cursor-pointer shadow-sm"
          >
            Đóng bảng
          </button>
        </div>
      </div>
    </div>
  );
};
