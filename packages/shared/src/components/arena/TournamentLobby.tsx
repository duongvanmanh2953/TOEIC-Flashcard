import React, { useId } from 'react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Play, Radio, X } from 'lucide-react';
import { TikTokLogo } from '../TikTokLogo';
import { VocabFlowLogo } from '../VocabFlowLogo';
import { LiveArenaBackground, BattleArenaBackground } from './ArenaBackgrounds';
import './tournament-lobby.css';

export type BroadcastStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED' | 'WAITING_FOR_LIVE' | 'ERROR' | 'MOCK_ACTIVE';

const statusLabels: Record<BroadcastStatus, string> = {
  DISCONNECTED: 'Chưa kết nối',
  CONNECTING: 'Đang xác thực',
  CONNECTED: 'Đã kết nối',
  WAITING_FOR_LIVE: 'Đang chờ kênh phát Live',
  ERROR: 'Kết nối gián đoạn',
  MOCK_ACTIVE: 'Chưa kết nối TikTok',
};

interface BroadcastLobbyProps {
  title: string;
  code: string;
  topic?: string;
  hostName?: string;
  audience?: number | null;
  onLeave: () => void;
  status: BroadcastStatus;
  message?: string;
  channel?: string;
  roomId?: string;
  onStart?: () => void;
  onDisconnect?: () => void;
  onTestComments?: () => void;
  latestComment?: { displayName: string; commentText: string };
  commentTestStatus?: 'idle' | 'pending' | 'received' | 'none';
  form?: {
    channel: string;
    roomId: string;
    secret: string;
    onChannel: (value: string) => void;
    onRoomId: (value: string) => void;
    onSecret: (value: string) => void;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  };
}

export function TournamentLobby({
  title, code, topic, hostName, audience, onLeave, status, message, channel, roomId, onStart, onDisconnect, onTestComments, commentTestStatus, latestComment, form,
}: BroadcastLobbyProps) {
  const id = useId();
  const ready = status === 'CONNECTED';
  const pending = status === 'CONNECTING';
  const channelSelected = Boolean(channel || roomId || form?.channel.trim() || form?.roomId.trim());
  return (
    <main className="tournament-lobby" data-status={status}>
      <LiveArenaBackground />
      <header className="tournament-bar">
        <div><VocabFlowLogo size="sm" alt="" /> <strong>VocabFlow</strong><span>TikTok Live</span></div>
        <button type="button" onClick={onLeave}><ArrowLeft size={17} /> <span>Về sảnh</span></button>
      </header>
      <div className={form ? 'tournament-setup' : 'tournament-waiting'}>
        <section className="tournament-identity">
          <div className="tournament-signal" aria-hidden="true">
            {form ? <TikTokLogo className="tournament-signal-icon" /> : <Radio className="tournament-signal-icon" />}
          </div>
          <p className="tournament-kicker">{form ? 'Phòng chờ Live' : 'Đang chuẩn bị Live'}</p>
          <h1>{title}</h1>
          {topic && <p className="tournament-topic">{topic}</p>}
          {!form && <p className="tournament-topic">{ready ? 'Kênh đã sẵn sàng. Đang chờ chủ phòng bắt đầu.' : 'Buổi thi sẽ mở sau khi chủ phòng kết nối luồng TikTok Live.'}</p>}
          <dl className="tournament-room-meta">
            {code && <div><dt>Mã phòng</dt><dd>{code}</dd></div>}
            {hostName && <div><dt>Chủ phòng</dt><dd>{hostName}</dd></div>}
            {audience != null && <div><dt>Đang xem</dt><dd>{audience.toLocaleString('vi-VN')}</dd></div>}
          </dl>
        </section>
        {form && (
          <section className="tournament-connector" aria-labelledby={id}>
            <header>
              <div>
                <h2 id={id}>Kết nối TikTok Live</h2>
                <p>{[channel, roomId ? `Room ID ${roomId}` : undefined].filter(Boolean).join(' · ') || 'Chọn kênh phát sóng'}</p>
              </div>
              <span className="tournament-connection-status" role="status"><i />{statusLabels[status]}</span>
            </header>
            <ol className="tournament-connection-progress">
              {[
                ['Kênh đã chọn', channelSelected],
                ['Phát hiện Live', ready],
                ['Sẵn sàng nhận bình luận', ready],
              ].map(([label, complete]) => (
                <li key={String(label)} data-complete={complete}><span>{complete && <Check size={13} />}</span>{label}</li>
              ))}
            </ol>
            {message && <p className="tournament-connection-message" role={status === 'ERROR' ? 'alert' : 'status'}>{status === 'ERROR' && <CircleAlert size={16} />} {message}</p>}
            {ready ? (
              <>
                <div className="tournament-actions">
                {onDisconnect && <button type="button" onClick={onDisconnect}>Ngắt kết nối</button>}
                {onTestComments && <button type="button" onClick={onTestComments} disabled={commentTestStatus === 'pending'}>
                  {commentTestStatus === 'pending' ? 'Đang nghe…' : 'Kiểm tra bình luận'}
                </button>}
                {onStart && <button type="button" className="tournament-primary" onClick={onStart}><Play size={16} /> Bắt đầu Live</button>}
                </div>
                {latestComment && <blockquote className="tournament-preview"><small>Bình luận mới nhất</small><strong>{latestComment.displayName}</strong><p>{latestComment.commentText}</p></blockquote>}
                {commentTestStatus === 'pending' && <p className="tournament-connection-message" role="status">Gửi một bình luận trên kênh TikTok trong 20 giây tới.</p>}
                {commentTestStatus === 'received' && <p className="tournament-connection-message" role="status">Đã nhận bình luận mới.</p>}
                {commentTestStatus === 'none' && <p className="tournament-connection-message" role="status">Chưa nhận được bình luận mới. Kiểm tra kênh đang Live và thử lại.</p>}
              </>
            ) : (
              <form className="tournament-connect-form" onSubmit={form.onSubmit}>
                <label>Tên kênh hoặc URL TikTok Live
                  <input value={form.channel} onChange={e => form.onChannel(e.target.value)} placeholder="@ten_kenh" autoComplete="off" autoCapitalize="none" spellCheck={false} disabled={pending} />
                </label>
                <details>
                  <summary>Tùy chọn kết nối</summary>
                  <label>Room ID <input value={form.roomId} inputMode="numeric" onChange={e => form.onRoomId(e.target.value)} disabled={pending} /></label>
                  <label>Session ID <input type="password" value={form.secret} onChange={e => form.onSecret(e.target.value)} autoComplete="off" disabled={pending} /></label>
                </details>
                <div className="tournament-actions">
                  <button className="tournament-primary" type="submit" disabled={pending}>
                    {pending ? 'Đang kết nối…' : status === 'ERROR' || status === 'WAITING_FOR_LIVE' ? 'Thử kết nối lại' : 'Kết nối TikTok'}
                    {!pending && <ArrowRight size={17} />}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

export function TournamentCountdown({ title, live, seconds }: { title: string; live: boolean; seconds: number | null }) {
  return (
    <div className="tournament-countdown" data-go={seconds === 0}>
      {live ? <LiveArenaBackground /> : <BattleArenaBackground />}
      <section className="tournament-countdown-card" aria-live="assertive">
        <span className="tournament-countdown-cup" aria-hidden="true"><img src="/assets/games/awards/champion-cup.webp" alt="" /></span>
        <p className="tournament-countdown-kicker">{live ? 'ĐẤU TRƯỜNG LIVE' : 'ĐẤU TRƯỜNG'}</p>
        <h1>{title}</h1>
        <p className="tournament-countdown-ready">Chuẩn bị vào trận</p>
        {seconds != null && <div className="tournament-countdown-number" key={seconds} aria-label={seconds === 0 ? 'Bắt đầu' : `Còn ${seconds} giây`}>
          <i aria-hidden="true" /><strong>{seconds === 0 ? 'GO' : seconds}</strong>
        </div>}
      </section>
    </div>
  );
}

export function TournamentConnectionDialog({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => { dialog.current?.showModal(); }, []);
  return (
    <dialog ref={dialog} className="tournament-connection-dialog" aria-label="Cấu hình kết nối TikTok" onCancel={onClose}>
      <button type="button" className="tournament-close" aria-label="Đóng cấu hình TikTok" onClick={onClose}><X size={20} /></button>
      {children}
    </dialog>
  );
}
