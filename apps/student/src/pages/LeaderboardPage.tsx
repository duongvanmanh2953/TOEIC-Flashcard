import '@vocabflow/shared/src/components/arena/arena-identity.css';
import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import {
  Trophy,
  Flame,
  Layers,
  ShieldCheck,
  Award,
  Crown,
  Zap,
  Gamepad2,
  Medal,
  Star,
  ChevronDown,
  ChevronUp,
  History,
  Search,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { CountryFlag } from '../components/language/CountryFlag';
import { HonorsPodium } from '@vocabflow/shared/src/components/arena/HonorsPodium';
import { UserAvatar } from '@vocabflow/shared/src/components/arena/UserAvatar';
import { CustomSelect } from '../components/ui/CustomSelect';

interface LeaderboardItem {
  rank: number;
  userId: string;
  displayName: string;
  avatar?: string | null;
  gender?: 'male' | 'female' | null;
  avatarAge?: 'child' | 'teen' | 'adult' | null;
  englishLevel?: string;
  score?: number;
  bestStreak?: number;
  masteredWordsCount?: number;
  currentStreak?: number;
  longestStreak?: number;
  speedPlacements?: number;
  isFairPlayVerified?: boolean;
  gameMode?: string;
  countryCode?: string;
}

const BADGE_MAP: Record<string, { label: string; icon: any; color: string }> = {
  CHAMPION_TOP_1: {
    label: 'Quán Quân Bảng Vàng',
    icon: Crown,
    color: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  },
  STREAK_WARRIOR_3: {
    label: 'Chiến Binh 3 Ngày',
    icon: Flame,
    color: 'bg-orange-500/20 text-orange-400 border-orange-500/40',
  },
  STREAK_MASTER_7: {
    label: 'Bậc Thầy Chuỗi 7 Ngày',
    icon: Flame,
    color: 'bg-rose-500/20 text-rose-400 border-rose-500/40',
  },
  VETERAN_10_MATCHES: {
    label: 'Kỳ Cựu Đấu Trường (10+ trận)',
    icon: Medal,
    color: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40',
  },
  ACCURACY_SNIPER: {
    label: 'Xạ Thủ Điểm Cao (1000+ XP)',
    icon: Zap,
    color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  },
};

const categories = [
  { id: 'games', title: 'Đấu trường PvP', unit: 'điểm' },
  { id: 'tiktok', title: 'TikTok Live', unit: 'điểm' },
  { id: 'xp', title: 'Kinh nghiệm', unit: 'XP' },
  { id: 'flashcards', title: 'Từ thành thạo', unit: 'từ' },
  { id: 'streak', title: 'Chuỗi học', unit: 'ngày' },
] as const;

type Category = typeof categories[number]['id'];
type Period = 'daily' | 'weekly' | 'all-time';
type UserBadge = string | { id: string; name: string; unlocked: boolean };

const periods: { id: Period; label: string }[] = [
  { id: 'daily', label: 'Hôm nay' },
  { id: 'weekly', label: '7 ngày' },
  { id: 'all-time', label: 'Mọi lúc' },
];

const modes = [
  ['ALL', 'Tất cả chế độ'],
  ['TRANSLATION_RUSH', 'Translation Rush'],
  ['WORD_BLITZ', 'Word Blitz'],
  ['SENTENCE_SPRINT', 'Sentence Sprint'],
  ['MISSING_WORD', 'Missing Word'],
  ['LISTENING_RUSH', 'Listening Rush'],
  ['SYNONYM_BATTLE', 'Synonym Battle'],
];

const formatScore = (value?: number) => value?.toLocaleString('vi-VN') ?? '–';
export const LeaderboardPage: React.FC = () => {
  const { user } = useAuth();
  const userId = user?.id;
  const [activeTab, setActiveTab] = useState<Category>('games');
  const [arenaPeriod, setArenaPeriod] = useState<Period>('daily');
  const [xpPeriod, setXpPeriod] = useState<Period>('weekly');
  const [livePeriod, setLivePeriod] = useState<Period>('weekly');
  const [selectedMode, setSelectedMode] = useState('ALL');
  const [retry, setRetry] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [livePage, setLivePage] = useState(1);
  const [userOverview, setUserOverview] = useState<any>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [viewedPlayer, setViewedPlayer] = useState<LeaderboardItem | null>(null);
  const [viewedOverview, setViewedOverview] = useState<any>(null);
  const [board, setBoard] = useState<{
    key: string; items: LeaderboardItem[]; podium: LeaderboardItem[];
    rank?: { rank: number; score?: number }; error?: boolean; pageCount?: number;
  }>();

  const category = categories.find(entry => entry.id === activeTab)!;
  const timeframe = activeTab === 'games' ? arenaPeriod : activeTab === 'xp' ? xpPeriod : livePeriod;
  const availablePeriods = activeTab === 'games' ? periods : periods.filter(period => period.id !== 'daily');
  const hasTimeFilter = activeTab === 'games' || activeTab === 'xp' || activeTab === 'tiktok';
  const boardKey = JSON.stringify([activeTab, timeframe, selectedMode, livePage, userId, retry]);
  const currentBoard = board?.key === boardKey ? board : undefined;
  const items = currentBoard?.items ?? [];
  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase('vi');
    return query ? items.filter(item => item.displayName.toLocaleLowerCase('vi').includes(query)) : items;
  }, [items, searchQuery]);
  const myRank = currentBoard?.rank;
  const myEntry = activeTab !== 'tiktok' ? items.find(item => item.userId === userId) : undefined;
  const labelScore = (entry: LeaderboardItem) => {
    const score = activeTab === 'flashcards' ? entry.masteredWordsCount
      : activeTab === 'streak' ? entry.currentStreak : entry.score;
    return `${formatScore(score)} ${category.unit}`;
  };

  useEffect(() => {
    let cancelled = false;
    setViewedOverview(null);
    if (viewedPlayer) {
      api.get(`/games/user-overview?${new URLSearchParams({ userId: viewedPlayer.userId })}`)
        .then(({ data }) => { if (!cancelled) setViewedOverview(data?.data ?? data); })
        .catch(() => { if (!cancelled) setViewedOverview({ error: true }); });
    }
    return () => { cancelled = true; };
  }, [viewedPlayer?.userId]);

  useEffect(() => {
    let cancelled = false;
    setUserOverview(null);
    if (userId) {
      api.get('/games/my-overview').then(({ data }) => {
        if (!cancelled) setUserOverview(data?.data ?? data);
      }).catch(() => {});
    }
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    let cancelled = false;
    async function loadBoard() {
      try {
        let next: NonNullable<typeof board>;
        if (activeTab === 'games') {
          const query = new URLSearchParams({ timeframe });
          if (selectedMode !== 'ALL') query.set('gameMode', selectedMode);
          if (userId) query.set('userId', userId);
          const response = await api.get(`/games/leaderboard?${query}`);
          const data = response.data?.data ?? response.data;
          const entries = data.items ?? [];
          next = { key: boardKey, items: entries, podium: entries, rank: data.currentUserRank };
        } else if (activeTab === 'tiktok') {
          const query = new URLSearchParams({ period: timeframe, page: String(livePage) });
          const response = await api.get(`/games/hall-of-fame/live?${query}`);
          const data = response.data?.data ?? response.data;
          next = {
            key: boardKey, items: data.items ?? [], podium: data.podium ?? [],
            pageCount: Math.max(1, Math.ceil((data.total ?? 0) / (data.pageSize || 10))),
          };
        } else {
          const query = activeTab === 'xp' ? `?timeframe=${timeframe}` : '';
          const response = await api.get(`/leaderboard/${activeTab}${query}`);
          const entries: LeaderboardItem[] = response.data?.data ?? response.data ?? [];
          const ownEntry = userId ? entries.find(entry => entry.userId === userId) : undefined;
          next = {
            key: boardKey, items: entries, podium: entries,
            rank: ownEntry && { rank: ownEntry.rank, score: ownEntry.score },
          };
        }
        if (!cancelled) setBoard(next);
      } catch {
        if (!cancelled) setBoard({ key: boardKey, items: [], podium: [], error: true });
      }
    }
    void loadBoard();
    return () => { cancelled = true; };
  }, [activeTab, timeframe, selectedMode, livePage, boardKey, userId]);

  function changePeriod(period: Period) {
    if (activeTab === 'games') setArenaPeriod(period);
    if (activeTab === 'xp') setXpPeriod(period);
    if (activeTab === 'tiktok') {
      setLivePeriod(period);
      setLivePage(1);
    }
  }

  return (
    <div className="honors-room honors-standings min-h-full w-full" data-category={activeTab} data-has-fixed-me={Boolean(myEntry)}>
      <div className="w-full px-4 pb-12 pt-5 sm:px-7 sm:pb-16 sm:pt-8">
        <header className="learning-feature arena-feature arena-feature--honors">
          <div className="arena-feature-copy">
            <h1 className="honors-title">Bảng Vàng</h1>
            <p>Vinh danh những người dẫn đầu Đấu trường, TikTok Live và hành trình học tập.</p>
            <div className="arena-feature-actions">
              <Link to="/games" className="arena-action"><Gamepad2 size={17} aria-hidden="true" /> Vào Đấu trường</Link>
            </div>
          </div>
        </header>

        {/* Category navigation and ranking filters */}
        <nav aria-label="Hạng mục bảng vàng" className="honors-controls honors-category-scroll mb-3">
          {categories.map(({ id, title }) => (
            <button type="button" key={id} aria-pressed={activeTab === id} onClick={() => setActiveTab(id)}>{title}</button>
          ))}
        </nav>
        <div className="honors-controls honors-filters mb-6">
          {activeTab === 'games' && (
            <CustomSelect label="Chế độ Đấu trường" value={selectedMode} onChange={value => setSelectedMode(String(value))}
              options={modes.map(([value, label]) => ({ value, label }))} size="sm" searchable={false}
              buttonClassName="honors-select-button" />
          )}
          {hasTimeFilter && (
            <>
              <CustomSelect className="honors-period-select" label="Khoảng thời gian" value={timeframe}
                onChange={value => changePeriod(value as Period)}
                options={availablePeriods.map(({ id, label }) => ({ value: id, label }))} size="sm"
                buttonClassName="honors-select-button" />
              {availablePeriods.map(({ id, label }) => (
                <button className="honors-period-button" type="button" key={id} aria-pressed={timeframe === id} onClick={() => changePeriod(id)}>{label}</button>
              ))}
            </>
          )}
        </div>

        <div className="honors-board-layout grid items-start gap-4 lg:grid-cols-12">
          {/* Podium and personal arena summary */}
            <section className="honors-podium-panel rounded-xl border border-[var(--honors-line)] p-4 sm:p-5 lg:col-span-5" aria-label="Bục vinh danh">
              <h2 className="mb-3 text-lg font-bold">{activeTab === "tiktok" ? "Bục vinh danh TikTok Live" : activeTab === "games" ? "Bục vinh danh Đấu trường" : `Bục vinh danh · ${category.title}`}</h2>
              {currentBoard && !currentBoard.error ? (
                <>
                <HonorsPodium players={currentBoard.podium} scoreLabel={labelScore} label={`Top 3 ${category.title}`}
                  renderFlag={player => player.countryCode ? (
                    <span className="absolute -bottom-1 -right-2"><CountryFlag countryCode={player.countryCode} size="xs" /></span>
                  ) : null} />
                </>
              ) : <div className="grid min-h-48 place-items-center text-sm text-[var(--honors-muted)]">
                {currentBoard?.error ? 'Bục vinh danh chưa tải được.' : 'Đang tải bục vinh danh…'}
              </div>}
            </section>

          {/* Full ranking for the selected category */}
          <section className="honors-ranking-panel min-w-0 overflow-hidden rounded-xl border lg:col-span-12 border-[var(--honors-line)]" aria-labelledby="rankings-heading" aria-busy={!currentBoard} data-empty={!items.length}>
            <h2 id="rankings-heading" className="flex items-center gap-2 p-4 text-base font-bold text-amber-100">
              <Trophy size={18} aria-hidden="true" /> Xếp hạng · {category.title}
            </h2>
            <label className="honors-ranking-search mx-4 mb-3 flex min-h-11 items-center gap-2 rounded-lg border border-[var(--honors-line)] px-3">
              <Search size={16} aria-hidden="true" className="shrink-0 text-[var(--honors-muted)]" />
              <input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} type="search" placeholder="Tìm theo tên người chơi…" aria-label="Tìm theo tên người chơi" />
              {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label="Xóa tìm kiếm"><X size={15} /></button>}
            </label>
            {items.length > 0 ? (
              <div className="honors-standings-scroll" tabIndex={0} aria-label="Danh sách xếp hạng" role="region"><table className="w-full table-fixed border-collapse text-sm">
                <thead className="text-xs text-[var(--honors-muted)]">
                  <tr className="border-y border-[var(--honors-line)]">
                    <th scope="col" className="w-14 px-2 py-2 text-center">Hạng</th>
                    <th scope="col" className="text-left">Người tham gia</th>
                    <th scope="col" className="w-[26%] px-3 text-right">Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map(item => {
                    const isMe = activeTab !== 'tiktok' && item.userId === userId;
                    const streak = item.bestStreak ?? item.currentStreak;
                    const RankIcon = item.rank === 1 ? Trophy : Medal;
                    return (
                      <tr key={item.userId + item.rank} data-current-user={isMe || undefined} className={`border-b border-[var(--honors-line)] ${isMe ? 'honors-current-player' : ''}`}>
                        <td className="py-2 text-center tabular-nums">
                          <span className={`inline-flex items-center gap-1 ${item.rank === 1 ? 'text-[var(--honors-gold)]' : item.rank === 2 ? 'text-[var(--honors-silver)]' : item.rank === 3 ? 'text-[var(--honors-bronze)]' : 'text-[var(--honors-muted)]'}`}>
                            {item.rank <= 3 && <RankIcon size={13} aria-hidden="true" />}{item.rank}
                          </span>
                        </td>
                        <th scope="row" className="py-2 pr-2 text-left font-semibold">
                          <div className="honors-ranking-player">
                            <button type="button" onClick={() => setViewedPlayer(item)} className="min-h-11 min-w-11 shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={`Xem hồ sơ ${item.displayName}`}>
                              <UserAvatar name={item.displayName} gender={item.gender ?? (item.rank % 2 ? 'male' : 'female')} ageGroup="adult" size="md" />
                            </button>
                            <div className="honors-ranking-player-info">
                              <span className="flex min-w-0 items-center gap-x-1.5 leading-snug">
                                <span className="min-w-0 max-w-full truncate" title={item.displayName}>{item.displayName}</span>
                                {isMe && <span className="honors-you-badge">Bạn</span>}
                                {item.countryCode && <CountryFlag countryCode={item.countryCode} size="xs" />}
                                {item.isFairPlayVerified && <ShieldCheck size={14} className="shrink-0 text-emerald-300" aria-label="Fair Play" />}
                              </span>
                              <span className="honors-ranking-player-meta text-xs font-normal text-[var(--honors-muted)]">
                                {[
                                  item.englishLevel && `CEFR ${item.englishLevel}`,
                                  item.gameMode && (modes.find(([value]) => value === item.gameMode)?.[1] ?? item.gameMode),
                                  activeTab === 'streak' && item.longestStreak != null ? `Dài nhất ${item.longestStreak} ngày`
                                    : activeTab !== 'streak' && streak != null ? `Chuỗi ${streak} ngày` : null,
                                  item.speedPlacements != null && `${item.speedPlacements} lần vào Top 3`,
                                ].filter(Boolean).join(' · ')}
                              </span>
                            </div>
                          </div>
                        </th>
                        <td className="break-words py-2 pl-1 pr-3 text-right font-bold tabular-nums text-amber-100">{labelScore(item)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
            ) : (
              <div className="border-t border-[var(--honors-line)] px-4 py-8 text-sm text-[var(--honors-muted)]" role={currentBoard?.error ? 'alert' : 'status'}>
                {!currentBoard ? 'Đang tải bảng xếp hạng…' : currentBoard.error ? 'Không tải được bảng xếp hạng.' : 'Chưa có kết quả trong hạng mục này.'}
                {currentBoard?.error && <div className="honors-controls mt-3"><button type="button" onClick={() => setRetry(value => value + 1)}>Thử lại</button></div>}
              </div>
            )}
            {items.length > 0 && filteredItems.length === 0 && <p className="border-t border-[var(--honors-line)] px-4 py-6 text-sm text-[var(--honors-muted)]" role="status">Không tìm thấy người chơi phù hợp.</p>}
            {activeTab === 'tiktok' && (currentBoard?.pageCount ?? 0) > 1 && (
              <nav aria-label="Trang xếp hạng TikTok" className="honors-controls items-center justify-end p-3">
                <button type="button" disabled={livePage === 1} onClick={() => setLivePage(page => page - 1)}>Trang trước</button>
                <span className="px-1 text-xs">{livePage}/{currentBoard?.pageCount}</span>
                <button type="button" disabled={livePage >= (currentBoard?.pageCount ?? 0)} onClick={() => setLivePage(page => page + 1)}>Trang sau</button>
              </nav>
            )}
            {myRank && activeTab === 'games' && (
              <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--honors-line)] p-3 text-sm">
                <span>Vị trí của bạn <strong className="text-[var(--honors-gold)]">#{myRank.rank}</strong></span>
                <span className="font-semibold text-[var(--honors-gold)]">{formatScore(myRank.score)} điểm</span>
              </div>
            )}
          </section>
          {/* 2.2 PERSONAL COMBATANT CARD (VỊ TRÍ CỦA BẠN) */}
          <div className="honors-personal-panel p-4 sm:p-5 rounded-xl border border-[var(--honors-line)] flex flex-col justify-between lg:col-span-7">
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--honors-line)]">
                <span className="text-sm font-semibold text-[var(--honors-gold)] flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  <span>Thành tích cá nhân</span>
                </span>
                <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[var(--color-primary-soft)] text-[var(--honors-accent)] border border-[var(--honors-line)]">
                  {userOverview ? `CEFR ${userOverview.englishLevel || 'B1'}` : 'Học Viên'}
                </span>
              </div>

              {/* Profile summary row */}
              <div className="flex items-center gap-3 py-3">
                <div className="relative shrink-0">
                  <UserAvatar src={user?.avatar || userOverview?.avatar} name={user?.displayName || 'Khách'} gender={user?.gender} ageGroup="adult" size="md" />
                  <span className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-black text-[9px] shadow">
                    #{userOverview?.arenaRank || '–'}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-black text-[.9rem] text-[var(--honors-ink)] truncate">
                    {user?.displayName || 'Đấu Sĩ Khách'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--honors-muted)] leading-relaxed">
                    <span className="min-w-0">Hạng Đấu trường <b className="text-[var(--honors-gold)] font-black">#{userOverview?.arenaRank ?? '–'}</b></span>
                  </div>
                </div>
              </div>

              {/* 4-Stat Grid */}
              <div className="grid grid-cols-2 gap-2 text-center text-xs">
                <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--honors-line)]">
                  <span className="text-xs font-bold text-[var(--honors-muted)] block">Tích Lũy</span>
                  <span className="font-black text-[var(--honors-gold)] text-sm tabular-nums">
                    {formatScore(userOverview?.lifetimePoints)} XP
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--honors-line)]">
                  <span className="text-xs font-bold text-[var(--honors-muted)] block">Điểm Tuần</span>
                  <span className="font-black text-[var(--honors-gold)] text-sm tabular-nums">
                    {formatScore(userOverview?.weeklyPoints ?? 0)} XP
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--honors-line)]">
                  <span className="text-xs font-bold text-[var(--honors-muted)] block">Chuỗi Học</span>
                  <span className="font-black text-rose-700 dark:text-rose-400 text-sm flex items-center justify-center gap-1">
                    <Flame className="w-3.5 h-3.5 fill-rose-400" />
                    <span>{userOverview?.currentStreak ?? 0} ngày</span>
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-[var(--surface-2)] border border-[var(--honors-line)]">
                  <span className="text-xs font-bold text-[var(--honors-muted)] block">Trận Đã Đấu</span>
                  <span className="font-black text-emerald-700 dark:text-emerald-400 text-sm tabular-nums">
                    {userOverview?.matchesPlayed ?? 0} trận
                  </span>
                </div>
              </div>

              {/* Badges preview */}
              {userOverview?.badges && userOverview.badges.length > 0 && (
                <div className="pt-2.5 flex flex-wrap items-center gap-1.5">
                  {(userOverview.badges as UserBadge[])
                    .filter(badge => typeof badge === 'string' || badge.unlocked)
                    .slice(0, 3)
                    .map(badgeRecord => {
                      const bKey = typeof badgeRecord === 'string' ? badgeRecord : badgeRecord.id;
                      const badge = BADGE_MAP[bKey] || {
                        label: typeof badgeRecord === 'string' ? badgeRecord : badgeRecord.name,
                        icon: Star,
                        color: 'bg-slate-800 text-slate-300',
                      };
                      const IconC = badge.icon;
                      return (
                        <span
                          key={bKey}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${badge.color}`}
                        >
                          <IconC className="w-2.5 h-2.5" />
                          <span>{badge.label}</span>
                        </span>
                      );
                    })}
                </div>
              )}
            </div>

            {/* Recent Match Collapsible */}
            {userOverview?.recentMatches && userOverview.recentMatches.length > 0 && (
              <div className="pt-2 mt-2 border-t border-[var(--honors-line)]">
                <button
                  type="button"
                  onClick={() => setShowHistory(!showHistory)}
                  className="w-full flex items-center justify-between text-xs font-bold text-[var(--honors-muted)] hover:text-[var(--honors-ink)] transition"
                >
                  <span className="flex items-center gap-1">
                    <History className="w-3 h-3 text-[var(--honors-gold)]" />
                    <span>Lịch sử 5 trận gần nhất</span>
                  </span>
                  {showHistory ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                {showHistory && (
                  <div className="mt-2 space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {userOverview.recentMatches.slice(0, 5).map((m: any, idx: number) => (
                      <div
                        key={m.id || idx}
                        className="p-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--honors-line)] flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-[var(--honors-ink)] truncate">{m.gameMode}</span>
                        <span className="font-black text-[var(--honors-gold)] tabular-nums">+{m.score} XP</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {myEntry && (
          <aside className="honors-fixed-me" aria-label={`Vị trí của bạn: hạng ${myEntry.rank}`}>
            <span className="honors-fixed-me-rank">#{myEntry.rank}</span>
            <UserAvatar name={myEntry.displayName} gender={myEntry.gender} ageGroup="adult" size="sm" />
            <span className="honors-fixed-me-name">{myEntry.displayName} <b>Bạn</b></span>
            <strong>{labelScore(myEntry)}</strong>
          </aside>
        )}
      {viewedPlayer && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/70 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setViewedPlayer(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="public-profile-title" className="w-full max-w-lg rounded-2xl border border-[var(--honors-line)] bg-[var(--honors-panel)] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3"><UserAvatar src={viewedPlayer.avatar} name={viewedPlayer.displayName} gender={viewedPlayer.gender} ageGroup="adult" size="md" /><div className="min-w-0"><h2 id="public-profile-title" className="truncate text-lg font-bold">{viewedPlayer.displayName}</h2><p className="text-sm text-[var(--honors-muted)]">Hồ sơ thành tích công khai</p></div></div>
              <button type="button" onClick={() => setViewedPlayer(null)} className="min-h-11 min-w-11 rounded-lg border border-[var(--honors-line)]" aria-label="Đóng hồ sơ">×</button>
            </div>
            {viewedOverview?.error ? <p role="alert" className="mt-4">Không tải được hồ sơ.</p> : !viewedOverview ? <p role="status" className="mt-4">Đang tải thông tin…</p> : <div className="mt-5 grid grid-cols-2 gap-3 text-center text-sm">
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Điểm Đấu trường</span><b>{formatScore(viewedOverview.lifetimePoints)} XP</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Điểm học tập</span><b>{formatScore(viewedOverview.totalXP)} XP</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Chuỗi hiện tại</span><b>{viewedOverview.currentStreak ?? 0} ngày</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Chuỗi dài nhất</span><b>{viewedOverview.bestStreak ?? 0} ngày</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Top 3</span><b>{viewedOverview.topThreeFinishes ?? 0} lần</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Số trận</span><b>{viewedOverview.matchesPlayed ?? 0}</b></div>
              <div className="rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Thứ hạng cao nhất</span><b>{viewedOverview.bestRank ? `#${viewedOverview.bestRank}` : '—'}</b></div>
              <div className="col-span-2 rounded-xl border border-[var(--honors-line)] p-3"><span className="block text-[var(--honors-muted)]">Trình độ CEFR</span><b>{viewedOverview.englishLevel || '—'}</b></div>
            </div>}
          </section>
        </div>
      )}
      </div>
    </div>
  );
};

export default LeaderboardPage;
