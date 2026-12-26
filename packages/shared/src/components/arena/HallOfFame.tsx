import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Medal, ShieldCheck, Trophy, Volume2, VolumeX, BookOpen } from 'lucide-react';
import type { ChampionshipPlayer, ChampionshipResult } from '../../index';
import { VocabFlowLogo } from '../VocabFlowLogo';
import { UserAvatar } from './UserAvatar';
import { FireworksLayer } from './FireworksLayer';
import { enableCeremonyAudio, playCeremonyAudio, stopCeremonyAudio } from './ceremonyAudio';
import { QuestionReviewModal, type ReviewQuestionItem } from './QuestionReviewModal';
import { ScoreReconciliationModal } from './ScoreReconciliationModal';
import './hall-of-fame.css';
import { HonorsPodium } from './HonorsPodium';

const number = new Intl.NumberFormat('vi-VN');
const EMPTY: ChampionshipPlayer[] = [];
const PAGE_SIZE = 10;

function PodiumPoints({ score, rank }: { score: number; rank: number }) {
  const [shown, setShown] = useState(score);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(score);
      return;
    }
    let frame = 0;
    setShown(0);
    const timer = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / 720);
        setShown(Math.round(score * (1 - (1 - progress) ** 3)));
        if (progress < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, rank === 1 ? 1430 : rank === 2 ? 580 : 970);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [score, rank]);
  return <><span aria-hidden="true">{number.format(shown)} điểm</span><span className="sr-only">{number.format(score)} điểm</span></>;
}

const RankingRow = memo(function RankingRow({ player, current, live }: {
  player: ChampionshipPlayer;
  current: boolean;
  live: boolean;
}) {
  const accuracy = player.answeredCount && player.correctCount !== undefined
    ? `${Math.round(100 * player.correctCount / player.answeredCount)}%`
    : '–';

  return (
    <tr data-medal={player.rank <= 3 ? player.rank : undefined} data-current={current}>
      <td><span className="hof-row-place">
        {player.rank === 1 ? <Trophy size={13} aria-hidden="true" /> : player.rank <= 3 && <Medal size={13} aria-hidden="true" />}
        {player.rank}
      </span></td>
      <th scope="row">
        <div className="hof-player">
          <UserAvatar src={player.avatar} name={player.displayName} size="sm" />
          <span title={player.username ? `${player.displayName} · @${player.username}` : player.displayName}>
            {player.displayName}{player.rank === 1 && <small className="hof-champion-label"> Quán quân</small>}{current && <small> · Bạn</small>}
            {live && player.username && <small className="hof-handle">@{player.username}</small>}
          </span>
        </div>
      </th>
      <td>{number.format(player.score)}</td>
      <td>{player.correctCount ?? '–'}</td>
      <td>{live ? player.speedPlacements ?? '–' : accuracy}</td>
    </tr>
  );
});

function Ranking({ players, currentUserId, live = false }: {
  players: ChampionshipPlayer[];
  currentUserId?: string;
  live?: boolean;
}) {
  const [page, setPage] = useState(0);
  const scrollRegion = useRef<HTMLDivElement>(null);
  const pageCount = Math.ceil(players.length / PAGE_SIZE);
  const visiblePage = Math.min(page, Math.max(0, pageCount - 1));
  const title = live ? 'Hạng 4–10 TikTok Live' : 'Arena Battle';
  const headingId = live ? 'hof-live-heading' : 'hof-arena-heading';

  const changePage = (nextPage: number) => {
    if (scrollRegion.current) scrollRegion.current.scrollTop = 0;
    setPage(nextPage);
  };

  return (
    <section className="hof-ranking" aria-labelledby={headingId}>
      <header>
        <h2 id={headingId}>{title}</h2>
        {pageCount > 1 && (
          <nav aria-label={`Trang xếp hạng ${title}`}>
            <button type="button" aria-label="Trang trước" disabled={!visiblePage}
              onClick={() => changePage(visiblePage - 1)}><ArrowLeft size={16} /></button>
            <span aria-live="polite">{visiblePage + 1}/{pageCount}</span>
            <button type="button" aria-label="Trang sau" disabled={visiblePage + 1 >= pageCount}
              onClick={() => changePage(visiblePage + 1)}><ArrowRight size={16} /></button>
          </nav>
        )}
      </header>
      {players.length ? (
        <div ref={scrollRegion} className="hof-table-scroll" tabIndex={0} role="region" aria-labelledby={headingId}>
          <table aria-labelledby={headingId}>
            <thead>
              <tr><th scope="col">Hạng</th><th scope="col">{live ? 'TikTok' : 'Người chơi'}</th>
                <th scope="col">Điểm</th><th scope="col">Đúng</th>
                <th scope="col">{live ? 'Top 3' : 'Chính xác'}</th></tr>
            </thead>
            <tbody>
              {players.slice(visiblePage * PAGE_SIZE, (visiblePage + 1) * PAGE_SIZE).map((player) => (
                <RankingRow key={player.userId} player={player} live={live} current={player.userId === currentUserId} />
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="hof-empty">{live ? 'Chưa có kết quả TikTok Live.' : 'Chưa có kết quả Arena Battle.'}</p>}
    </section>
  );
}

interface HallOfFameProps {
  result: ChampionshipResult | null;
  roomCode: string;
  matchName: string;
  live?: boolean;
  currentUserId?: string;
  error?: string;
  onLeave: () => void;
  onStay?: () => void;
  onReopenRoom?: () => void;
  onNextMatch?: () => void;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
  history?: ReviewQuestionItem[];
}

export function HallOfFame({
  result, roomCode, matchName, live = false, currentUserId, error, onLeave, onStay, onReopenRoom, onNextMatch, soundEnabled, onToggleSound, history,
}: HallOfFameProps) {
  const [nextSeconds, setNextSeconds] = useState<number | null>(null);
  useEffect(() => {
    if (!result?.autoNextMatchAt) { setNextSeconds(null); return; }
    const update = () => setNextSeconds(Math.max(0, Math.ceil((result.autoNextMatchAt! - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 250);
    return () => window.clearInterval(timer);
  }, [result?.autoNextMatchAt]);
  const arena = result?.inAppRanking ?? result?.ranking ?? EMPTY;
  const tiktok = result?.commenterRanking ?? EMPTY;
  const [podiumCategory, setPodiumCategory] = useState<'arena' | 'tiktok'>();
  const showLive = tiktok.length > 0 && arena.length === 0 || (podiumCategory ? podiumCategory === 'tiktok' : live);
  const featured = showLive ? tiktok : arena;
  const runnersUp = tiktok.filter(player => player.rank >= 4 && player.rank <= 10);
  const winner = featured.find(player => player.rank === 1);
  const ownPlayer = arena.find(player => player.userId === currentUserId);
  const examDuration = history?.[0]?.examDurationMs;
  const examStats = examDuration !== undefined && history?.length ? {
    points: history.reduce((sum, item) => sum + (item.scoreEarned ?? 0), 0),
    correct: history.filter(item => item.isCorrect).length,
    wrong: history.filter(item => !item.isCorrect && !item.skipped).length,
    skipped: history.filter(item => item.skipped).length,
    seconds: Math.floor(examDuration / 1000),
  } : null;
  const [modal, setModal] = useState<'review' | 'reconciliation'>();
  const [localSound, setLocalSound] = useState(false);
  const sound = soundEnabled ?? localSound;
  const soundRef = useRef(sound);
  const [celebrating, setCelebrating] = useState(false);
  const [revealing, setRevealing] = useState(true);
  const hasWinner = Boolean(winner);
  const closeModal = useCallback(() => setModal(undefined), []);

  const playBurst = useCallback(() => {
    if (soundRef.current) void playCeremonyAudio('firework', .30);
  }, []);
  const toggleSound = () => {
    if (!sound) {
      enableCeremonyAudio();
      if (celebrating && hasWinner) void playCeremonyAudio('fanfare', .33);
    } else stopCeremonyAudio();
    if (onToggleSound) onToggleSound();
    else setLocalSound(!sound);
  };
  useEffect(() => { soundRef.current = sound; }, [sound]);
  useEffect(() => {
    if (!hasWinner) return;
    const cue = (clip: Parameters<typeof playCeremonyAudio>[0], volume: number) => {
      if (soundRef.current) void playCeremonyAudio(clip, volume);
    };
    const timers = [
      window.setTimeout(() => cue('trophy', .32), 440),
      window.setTimeout(() => cue('applause', .28), 900),
      window.setTimeout(() => {
        cue('fanfare', .36);
      }, 1580),
      window.setTimeout(() => setRevealing(false), 1900),
      window.setTimeout(() => {
        setCelebrating(true);
        cue('crowd', .34);
      }, 2380),
    ];
    return () => {
      timers.forEach(id => window.clearTimeout(id));
      stopCeremonyAudio();
    };
  }, [hasWinner]);
  const reviewHistory = history?.length ? history : result?.questionReview;
  const players = [...arena, ...tiktok];
  const totalCorrect = players.length > 0 && players.every((player) => player.correctCount !== undefined)
    ? players.reduce((total, player) => total + (player.correctCount ?? 0), 0)
    : undefined;
  const mostCorrect = featured.reduce<ChampionshipPlayer | undefined>((best, player) =>
    (player.correctCount ?? 0) > (best?.correctCount ?? 0) ? player : best, undefined);
  const quickest = showLive ? featured.reduce<ChampionshipPlayer | undefined>((best, player) =>
    (player.speedPlacements ?? 0) > (best?.speedPlacements ?? 0) ? player : best, undefined) : undefined;
  const seconds = result?.durationMs === undefined ? undefined : Math.floor(result.durationMs / 1000);
  const stats = result ? [
    { label: 'Người chơi', value: result.totalParticipants },
    { label: 'Câu hỏi', value: result.playedRounds },
    { label: 'Thời lượng', value: seconds === undefined ? undefined : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` },
    { label: 'Bình luận hợp lệ', value: result.totalValidComments },
    { label: 'Đáp án đúng', value: totalCorrect },
    { label: showLive ? 'Điểm vô địch TikTok' : 'Điểm vô địch Arena', value: winner ? number.format(winner.score) : undefined },
  ].filter(({ value }) => value !== undefined) : [];

  return (
    <main className="hof honors-room min-h-full w-full" aria-labelledby="hof-title" data-live={live} data-revealing={revealing && hasWinner}>
      {hasWinner && <FireworksLayer active={celebrating} onLargeBurst={playBurst} />}
      <div className="hof-inner">
        <header className="hof-header">
          <div className="hof-brand"><VocabFlowLogo size="sm" alt="" /><span>VocabFlow <b>Hall of Fame</b></span></div>
          <div className="hof-match"><span>{matchName}</span><small title={roomCode}>#{roomCode}</small></div>
          <p className="hof-status"><Check size={14} aria-hidden="true" /> Đã kết thúc</p>
          <button className="hof-sound" type="button" aria-pressed={sound} aria-label={sound ? 'Tắt âm thanh' : 'Bật âm thanh'}
            title={sound ? 'Tắt âm thanh' : 'Bật âm thanh'} onClick={toggleSound}>{sound ? <Volume2 size={18} /> : <VolumeX size={18} />}</button>
        </header>
        <div className="hof-title">
          <h1 className="honors-title" id="hof-title">{examStats ? 'Kết quả bài thi' : 'Bảng Vàng'}</h1>
          {nextSeconds !== null && <p className="hof-next-live" role="status">{nextSeconds > 0 ? `Bộ câu hỏi mới sau ${nextSeconds}s` : 'Đang chuẩn bị bộ câu hỏi mới…'}<span>Điểm phòng được giữ và cộng dồn</span></p>}
        </div>
        {result ? (
          <>
            {error && <p className="hof-empty" role="alert">{error}</p>}
            {examStats && (
              <dl className="hof-stats quiz-exam-summary" aria-label="Kết quả của bạn">
                <div><dt>Điểm</dt><dd>{examStats.points}</dd></div>
                <div><dt>Đúng</dt><dd>{examStats.correct}</dd></div>
                <div><dt>Sai</dt><dd>{examStats.wrong}</dd></div>
                <div><dt>Chưa trả lời</dt><dd>{examStats.skipped}</dd></div>
                <div><dt>Thời gian</dt><dd>{Math.floor(examStats.seconds / 60)}:{String(examStats.seconds % 60).padStart(2, '0')}</dd></div>
              </dl>
            )}
            {featured.length > 0 ? (
              <section className="hof-stage" aria-label="Bục vinh danh">
                {arena.length > 0 && tiktok.length > 0 && (
                  <div className="honors-controls hof-podium-controls" role="group" aria-label="Hạng mục vinh danh">
                    <button type="button" aria-pressed={!showLive} onClick={() => setPodiumCategory('arena')}>Arena Battle</button>
                    <button type="button" aria-pressed={showLive} onClick={() => setPodiumCategory('tiktok')}>TikTok Live</button>
                  </div>
                )}
                <HonorsPodium players={featured} label={showLive ? 'Top 3 TikTok Live' : 'Top 3 Arena Battle'}
                  scoreLabel={player => `${number.format(player.score)} điểm`}
              renderScore={player => <PodiumPoints score={player.score} rank={player.rank} />} />
              </section>
            ) : !examStats && (
              <p className="hof-empty hof-no-podium"><Trophy size={24} aria-hidden="true" /> Chưa có người chơi được xếp hạng.</p>
            )}
            <div className="hof-rankings" data-tracks={arena.length > 0 && (live || tiktok.length > 0) ? 'both' : 'single'}>
              {live && runnersUp.length > 0 && <Ranking players={runnersUp} live />}
              {(!live && !examStats || arena.length > 0) && <Ranking players={arena} currentUserId={currentUserId} />}
              {!live && runnersUp.length > 0 && <Ranking players={runnersUp} live />}
            </div>
            <div className="hof-recap-grid">
              {(mostCorrect || quickest) && <section className="hof-recap">
                <h2>Giải đặc biệt</h2>
                <dl className="hof-stats">
                  {mostCorrect && <div><dt>Nhiều câu đúng nhất</dt><dd>{mostCorrect.displayName} · {mostCorrect.correctCount}</dd></div>}
                  {quickest && <div><dt>Nhiều lần vào Top 3 nhất</dt><dd>{quickest.displayName} · {quickest.speedPlacements}</dd></div>}
                </dl>
              </section>}
              {stats.length > 0 && <section className="hof-recap">
                <h2>Tổng kết trận</h2>
                <dl className="hof-stats" aria-label="Thống kê trận đấu">
                  {stats.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
              </section>}
            </div>
          </>
        ) : error ? (
          <p className="hof-empty" role="alert">{error}</p>
        ) : <p className="hof-empty" role="status">Đang tải kết quả chính thức…</p>}
        <footer className="hof-actions">
          {reviewHistory?.length ? <button type="button" onClick={() => setModal('review')}><BookOpen size={17} /> Xem lại đáp án</button> : null}
          {ownPlayer && history?.length ? <button type="button" onClick={() => setModal('reconciliation')}><ShieldCheck size={17} /> Đối soát điểm</button> : null}
          <button type="button" onClick={onLeave}>Thoát phòng</button>
          {onNextMatch && onStay && <button type="button" onClick={onStay}>Ở lại phòng</button>}
          {onNextMatch && <button type="button" onClick={onNextMatch}>Trận kế tiếp</button>}
          {onReopenRoom && <button type="button" onClick={onReopenRoom}>Mở lại phòng</button>}
        </footer>
      </div>
      {modal === 'review' && <QuestionReviewModal isOpen onClose={closeModal} history={reviewHistory} totalRounds={result?.playedRounds} />}
      {modal === 'reconciliation' && <ScoreReconciliationModal isOpen onClose={closeModal} onOpenReview={() => setModal('review')}
        history={history} totalRounds={result?.playedRounds} totalScore={ownPlayer?.score} matchTitle={matchName}
        playerName={ownPlayer?.displayName} playerAvatar={ownPlayer?.avatar} finishedAt={result?.finishedAt} />}
    </main>
  );
}
