import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, LoaderCircle, Radio } from 'lucide-react';
import api from '../../lib/api';
import { useLearning } from '../../contexts/LearningContext';

function getTikTokHandle(input: string) {
  const value = input.trim();
  const match = value.match(/(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@?([\w.]+)/i);
  return (match?.[1] ?? value.replace(/^@/, '')).trim();
}

export const TikTokLiveTestPage: React.FC = () => {
  const navigate = useNavigate();
  const { activeLanguage } = useLearning();
  const [channelInput, setChannelInput] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const startTest = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    const channel = getTikTokHandle(channelInput);
    if (!/^[a-zA-Z0-9_.]{2,32}$/.test(channel)) {
      setError('Nhập tên kênh TikTok hoặc URL kênh hợp lệ.');
      return;
    }

    setCreating(true);
    try {
      const response: any = await api.post('/games/rooms', {
        title: `Live test · @${channel}`,
        languageId: activeLanguage.id,
        gameMode: 'TRANSLATION_RUSH',
        sourceType: 'SYSTEM_PRESET',
        difficulty: 'INTERMEDIATE',
        questionCount: 10,
        roundDurationSec: 15,
        maxPlayers: 10000,
        isLiveMode: true,
        allowLateJoin: true,
        visibility: 'PRIVATE',
        shuffleQuestions: true,
        shuffleOptions: true,
        showAnswerAfterEach: true,
      });
      const room = response?.data?.data ?? response?.data ?? response;
      if (!room?.roomCode) throw new Error('Máy chủ chưa trả về mã phòng. Vui lòng thử lại.');
      const query = new URLSearchParams({ mode: 'TRANSLATION_RUSH', lang: activeLanguage.id, type: 'live', liveChannel: channel });
      navigate(`/games/room/${encodeURIComponent(room.roomCode)}?${query.toString()}`);
    } catch (requestError: any) {
      setError(requestError?.response?.data?.message || requestError?.message || 'Chưa tạo được phòng thử Live.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#0b1019] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <Link to="/games" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-300 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
          <ArrowLeft size={17} aria-hidden="true" /> Sảnh đấu trường
        </Link>
        <section className="mt-5 overflow-hidden rounded-3xl border border-white/10 bg-[#111a28] shadow-2xl shadow-black/30">
          <div className="border-b border-white/10 bg-[radial-gradient(ellipse_at_top_right,rgba(254,44,85,.2),transparent_55%)] px-5 py-6 sm:px-8 sm:py-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-rose-300/20 bg-rose-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-rose-200"><Radio size={14} aria-hidden="true" /> TikTok Live · Test kết nối thật</span>
            <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">Thử bắt bình luận Live</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">Nhập tên kênh hoặc URL TikTok đang phát. Hệ thống sẽ tạo phòng thử riêng, mở giao diện đấu và tự kết nối để nhận bình luận thật.</p>
          </div>
          <form onSubmit={startTest} className="space-y-5 p-5 sm:p-8">
            <label htmlFor="live-test-channel" className="block text-sm font-bold text-slate-100">Tên kênh hoặc URL TikTok Live</label>
            <input
              id="live-test-channel"
              type="text"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              value={channelInput}
              onChange={event => setChannelInput(event.target.value)}
              placeholder="@tenkenh hoặc https://www.tiktok.com/@tenkenh/live"
              className="min-h-12 w-full rounded-xl border border-white/15 bg-[#0a111c] px-4 text-base text-white outline-none placeholder:text-slate-500 focus:border-rose-300 focus:ring-2 focus:ring-rose-300/20"
              aria-describedby="live-test-hint live-test-error"
              required
            />
            <p id="live-test-hint" className="text-sm leading-6 text-slate-400">Kênh cần đang phát trực tiếp. Bình luận sẽ xuất hiện trong phòng đấu sau khi kết nối thành công.</p>
            {error && <p id="live-test-error" role="alert" className="rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm font-semibold text-rose-200">{error}</p>}
            <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-slate-500">Tạo phòng riêng · 10 câu · chỉ dùng để kiểm tra kết nối</span>
              <button type="submit" disabled={creating} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-rose-950/30 transition hover:bg-rose-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200 disabled:cursor-wait disabled:opacity-70">
                {creating ? <><LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> Đang tạo phòng…</> : <><Radio size={17} aria-hidden="true" /> Vào phòng và bắt bình luận</>}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
};
