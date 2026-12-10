import React, { useState, useEffect } from 'react';
import {
  Clock, Zap, Target, BookOpen, PenTool, 
  RotateCcw, Sparkles, ChevronRight, Loader2
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';

interface QueueItem {
  id: string;
  word: string;
  meaningVi: string;
  cefrLevel: string;
  category: 'DUE' | 'CONTEXT_WEAK' | 'PRODUCTION_WEAK' | 'FORGOTTEN';
  recommendedMode: string;
}

export const SmartQueueBar: React.FC = () => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'ALL' | 'DUE' | 'CONTEXT' | 'PRODUCTION' | 'FORGOTTEN'>('ALL');
  const [sessionMinutes, setSessionMinutes] = useState<3 | 5 | 10>(5);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchQueue = async () => {
    setLoading(true);
    try {
      const res: any = await api.get('/vocabulary/smart-queue', {
        params: { filter, minutes: sessionMinutes },
      });
      const data = res?.data || res;
      setQueue(data?.items || []);
    } catch (err) {
      console.warn('Failed to load smart queue:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueue();
  }, [filter, sessionMinutes]);

  const handleStartSmartReview = () => {
    navigate(`/review?mode=SMART&filter=${filter}&duration=${sessionMinutes}`);
  };

  return (
    <div className="glass-panel p-5 rounded-3xl text-[var(--color-text)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="size-8 shrink-0 rounded-xl bg-[var(--color-primary-soft)] text-[var(--primary-hover)] flex items-center justify-center">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[var(--color-text)] flex flex-wrap items-center gap-1.5">
              <span>Hàng Đợi Trí Nhớ Thông Minh (Smart Review Queue)</span>
              <span className="px-1.5 py-0.5 rounded text-[11px] font-bold whitespace-nowrap bg-[var(--color-primary-soft)] text-[var(--primary-hover)]">
                FSRS AI
              </span>
            </h4>
            <p className="text-xs text-[var(--color-text-muted)]">
              Lọc theo điểm yếu nhận thức & chế độ học siêu ngắn (Micro-learning)
            </p>
          </div>
        </div>

        {/* Micro-learning Presets */}
        <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-2)] rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold self-start sm:self-auto">
          <span className="text-xs text-[var(--color-text-muted)] px-2 flex shrink-0 items-center gap-1">
            <Clock className="w-3 h-3" /> Thời gian:
          </span>
          {([3, 5, 10] as const).map((mins) => (
            <button
              key={mins}
              onClick={() => setSessionMinutes(mins)}
              aria-pressed={sessionMinutes === mins}
              className={`min-h-11 min-w-11 px-2.5 rounded-lg transition text-xs font-bold focus-visible:ring-2 focus-visible:ring-[var(--primary-hover)] ${
                sessionMinutes === mins
                  ? 'bg-[var(--color-primary-soft)] text-[var(--primary-hover)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto text-xs">
        {[
          { key: 'ALL', label: 'Tất cả từ cần học' },
          { key: 'DUE', label: 'Tới hạn ôn (SRS Due)' },
          { key: 'CONTEXT', label: 'Yếu ngữ cảnh câu' },
          { key: 'PRODUCTION', label: 'Yếu tạo câu (Active)' },
          { key: 'FORGOTTEN', label: 'Vừa bị quên' },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key as any)}
            aria-pressed={filter === f.key}
            className={`min-h-11 px-3 rounded-xl transition text-xs font-semibold shrink-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--primary-hover)] ${
              filter === f.key
                ? 'bg-[var(--color-primary-soft)] text-[var(--primary-hover)] font-bold'
                : 'bg-[var(--surface-2)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Summary and Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="text-xs text-[var(--color-text-muted)]">
          {loading ? (
            <span className="flex items-center gap-1.5 text-[var(--primary-hover)]">
              <Loader2 className="w-3 h-3 animate-spin" /> Đang tối ưu hàng đợi học...
            </span>
          ) : (
            <span>
              Đã tuyển chọn <strong>{queue.length}</strong> từ vựng phù hợp cho phiên <strong>{sessionMinutes} phút</strong>.
            </span>
          )}
        </div>

        <button
          onClick={handleStartSmartReview}
          disabled={loading || queue.length === 0}
          className="btn-glass-primary min-h-11 disabled:opacity-50 flex items-center gap-1.5"
        >
          <span>Bắt đầu ôn {sessionMinutes}m</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
