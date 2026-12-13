import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, RotateCcw, Target, Users, X } from 'lucide-react';
import api from '../../lib/api';

type RoomDetails = {
  roomCode: string;
  title: string;
  status: string;
  isLiveMode: boolean;
  scheduledStartsAt?: string | number | null;
  scheduledEndsAt?: string | number | null;
  startedAt?: string | number | null;
  finishedAt?: string | number | null;
  durationMs?: number | null;
  participantCount: number;
  completedCount: number;
  answeredCount: number;
  averageAccuracy: number;
  playedRounds: number;
  totalRounds: number;
  topParticipants: Array<{ userId: string; displayName: string; rank: number; score: number; accuracy: number }>;
};

const formatDate = (value?: string | number | null) => value
  ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
  : 'Chưa ghi nhận';

const formatDuration = (value?: number | null) => {
  if (!value || value < 0) return 'Chưa có dữ liệu';
  const totalSeconds = Math.round(value / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes ? `${minutes} phút ${seconds} giây` : `${seconds} giây`;
};

export const RoomEventDetailsModal: React.FC<{
  room: any | null;
  onClose: () => void;
  onReopen: (room: any) => void;
}> = ({ room, onClose, onReopen }) => {
  const [details, setDetails] = useState<RoomDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const closeButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!room) return;
    let cancelled = false;
    setDetails(null);
    setError('');
    setLoading(true);
    api.get(`/games/rooms/${encodeURIComponent(room.roomCode)}/details`)
      .then((response: any) => {
        if (!cancelled) setDetails(response?.data?.data ?? response?.data);
      })
      .catch((requestError: any) => {
        if (!cancelled) setError(requestError?.response?.data?.message || 'Chưa tải được thông tin sự kiện.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [room?.roomCode]);

  useEffect(() => {
    if (!room) return;
    closeButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [room?.roomCode, onClose]);

  if (!room) return null;

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/75 p-3 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="room-event-title" className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-400/30 bg-slate-950 text-white shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">{room.isLiveMode ? 'Sự kiện TikTok Live' : 'Sự kiện đấu trường'} · #{room.roomCode}</p>
            <h2 id="room-event-title" className="mt-1 truncate text-lg font-black">{room.title}</h2>
          </div>
          <button ref={closeButton} type="button" onClick={onClose} aria-label="Đóng chi tiết" className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-lg text-slate-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"><X size={18} /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {loading && <p role="status" className="py-8 text-center text-sm text-slate-300">Đang tải thống kê sự kiện…</p>}
          {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
          {details && !loading && <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: 'Người tham gia', value: details.participantCount, Icon: Users },
                { label: 'Hoàn thành', value: details.completedCount, Icon: CheckCircle2 },
                { label: 'Có trả lời', value: details.answeredCount, Icon: Target },
                { label: 'Độ chính xác', value: `${details.averageAccuracy}%`, Icon: Target },
              ].map(({ label, value, Icon }) => <div key={label} className="rounded-xl border border-white/10 bg-white/[.04] p-3">
                <Icon size={16} className="text-amber-300" aria-hidden="true" />
                <p className="mt-2 text-xl font-black tabular-nums">{value}</p>
                <p className="text-xs text-slate-400">{label}</p>
              </div>)}
            </div>
            <dl className="grid gap-x-5 gap-y-3 rounded-xl border border-white/10 p-4 text-sm sm:grid-cols-2">
              <div><dt className="flex items-center gap-2 text-slate-400"><CalendarDays size={15} /> Lịch mở</dt><dd className="mt-1 font-semibold">{formatDate(details.scheduledStartsAt)}</dd></div>
              <div><dt className="flex items-center gap-2 text-slate-400"><CalendarDays size={15} /> Lịch kết thúc</dt><dd className="mt-1 font-semibold">{formatDate(details.scheduledEndsAt)}</dd></div>
              <div><dt className="flex items-center gap-2 text-slate-400"><Clock3 size={15} /> Bắt đầu thực tế</dt><dd className="mt-1 font-semibold">{formatDate(details.startedAt)}</dd></div>
              <div><dt className="flex items-center gap-2 text-slate-400"><Clock3 size={15} /> Kết thúc thực tế</dt><dd className="mt-1 font-semibold">{formatDate(details.finishedAt)}</dd></div>
              <div><dt className="text-slate-400">Thời lượng</dt><dd className="mt-1 font-semibold">{formatDuration(details.durationMs)}</dd></div>
              <div><dt className="text-slate-400">Tiến độ câu hỏi</dt><dd className="mt-1 font-semibold">{details.playedRounds}/{details.totalRounds} câu</dd></div>
            </dl>
            <section aria-labelledby="room-event-ranking" className="overflow-hidden rounded-xl border border-white/10">
              <h3 id="room-event-ranking" className="border-b border-white/10 px-4 py-3 text-sm font-bold text-amber-200">Kết quả nổi bật</h3>
              {details.topParticipants.length ? <ol className="divide-y divide-white/5">
                {details.topParticipants.map(player => <li key={player.userId} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-400/10 font-bold text-amber-200">{player.rank}</span>
                  <span className="truncate font-semibold">{player.displayName}</span>
                  <span className="text-right text-xs tabular-nums text-slate-300">{player.score}đ · {player.accuracy}%</span>
                </li>)}
              </ol> : <p className="px-4 py-5 text-sm text-slate-400">Chưa có kết quả để thống kê.</p>}
            </section>
          </>}
        </div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-white/10 p-4">
          {details && ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(details.status) && <button type="button" onClick={() => onReopen(room)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-bold text-slate-950 hover:bg-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"><RotateCcw size={16} /> Mở lại sự kiện</button>}
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold hover:bg-white/10">Đóng</button>
        </footer>
      </section>
    </div>
  );
};
