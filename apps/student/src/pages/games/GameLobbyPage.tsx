import '@vocabflow/shared/src/components/arena/quiz-workspace.css';
import '@vocabflow/shared/src/components/arena/arena-identity.css';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useLearning } from '../../contexts/LearningContext';
import api, { extractApiData } from '../../lib/api';
import {
  Zap,
  Users,
  Trophy,
  ArrowRight,
  Play,
  Calendar,
  Heart,
  PlusCircle,
  Lock,
  Search,
  Hash,
  KeyRound,
  RotateCw,
  CircleDot,
  CheckCircle2,
  Clock3,
  Radio,
  Bot,
  LayoutGrid,
  List,
  Pencil,
  Info,
  RotateCcw,
  Trash2,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useTranslation } from '../../i18n';
import { TikTokLogo, TikTokColorLogo, type ArenaLobbyHours } from '@vocabflow/shared';
import { CreateCustomRoomModal } from '../../components/games/CreateCustomRoomModal';
import { RoomEventDetailsModal } from '../../components/games/RoomEventDetailsModal';
import { EnterRoomPasswordModal } from '../../components/games/EnterRoomPasswordModal';
import { FilterSelect } from '../../components/ui/FilterSelect';
import { CountryFlag } from '../../components/language/CountryFlag';

interface ScheduleItem {
  gameMode: string;
  title: string;
  scheduleTime: string;
  durationMinutes: number;
  questionCount: number;
  difficulty: string;
  scoreMultiplier: number;
  status: 'OPEN' | 'UPCOMING' | 'CLOSED';
}

interface LobbyData {
  hoursStatus: ArenaLobbyHours & {
    serverTime: string;
    countdownSeconds: number;
    timezone: string;
  };
  schedule: ScheduleItem[];
  activeRooms: Array<{
    roomCode: string;
    gameMode: string;
    title: string;
    status: string;
    playerCount: number;
    currentRound: number;
    totalRounds: number;
    players: Array<{ userId: string; displayName: string; avatar?: string; score: number; rank: number }>;
  }>;
}

const getRoomState = (room: any) => {
  const status = String(room.status || '').toUpperCase();
  if (['IN_PROGRESS', 'ROUND_SUMMARY', 'STARTING', 'LIVE'].includes(status)) {
    return room.isLiveMode
      ? { label: 'Đang live', className: 'bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-300', icon: Radio }
      : { label: status === 'STARTING' ? 'Sắp bắt đầu' : 'Đang thi đấu', className: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300', icon: CircleDot };
  }
  if (['COMPLETED', 'FINISHED', 'CANCELLED', 'EXPIRED'].includes(status)) {
    return { label: 'Đã kết thúc', className: 'bg-slate-100 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600', icon: CheckCircle2 };
  }
  return { label: room.isLiveMode ? 'Chờ live' : 'Chờ bắt đầu', className: 'bg-amber-500/10 text-amber-800 border-amber-500/25 dark:text-amber-300', icon: Clock3 };
};

const canConfigureRoom = (room: any) => ['WAITING', 'COMPLETED', 'CANCELLED', 'EXPIRED'].includes(String(room?.status ?? '').toUpperCase());

const RoomStateBadge: React.FC<{ room: any }> = ({ room }) => {
  const state = getRoomState(room);
  const Icon = state.icon;
  return <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold ${state.className}`}><Icon size={12} aria-hidden="true" />{state.label}</span>;
};

const RoomOwnerMenu: React.FC<{
  onConfigure: (event: React.MouseEvent) => void;
  onDetails: (event: React.MouseEvent) => void;
  onReopen: (event: React.MouseEvent) => void;
  onDelete: (event: React.MouseEvent) => void;
  canEdit: boolean;
  canReopen: boolean;
  deleting: boolean;
}> = ({ onConfigure, onDetails, onReopen, onDelete, canEdit, canReopen, deleting }) => (
  <details className="relative">
    <summary aria-label="Thao tác phòng" title="Thao tác phòng" className="grid min-h-11 min-w-11 place-items-center cursor-pointer list-none rounded-xl text-slate-500 transition hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:text-slate-300 dark:hover:text-white [&::-webkit-details-marker]:hidden">
      <MoreVertical size={18} aria-hidden="true" />
    </summary>
    <div className="absolute right-0 top-full z-20 mt-1 w-44 rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
      <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onDetails(event); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-slate-200 dark:hover:bg-slate-800"><Info size={15} aria-hidden="true" /> Chi tiết sự kiện</button>
      <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onConfigure(event); }} disabled={!canEdit} title={canEdit ? undefined : 'Không thể chỉnh cấu hình khi trận đang diễn ra'} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"><Pencil size={15} aria-hidden="true" /> Sửa phòng</button>
      {canReopen && <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onReopen(event); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-amber-700 hover:bg-amber-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 dark:text-amber-300 dark:hover:bg-amber-950/40"><RotateCcw size={15} aria-hidden="true" /> Mở lại phòng</button>}
      <button type="button" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); onDelete(event); }} disabled={deleting} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 disabled:opacity-50 dark:text-rose-300 dark:hover:bg-rose-950/40"><Trash2 size={15} aria-hidden="true" /> {deleting ? 'Đang xóa…' : 'Xóa phòng'}</button>
    </div>
  </details>
);

export const GameLobbyPage: React.FC = () => {
  const { user, isGuest, promptLogin } = useAuth();
  const { activeLanguage } = useLearning();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const pendingAction = searchParams.get('arenaAction');
  const canPlay = Boolean(user && !isGuest);

  const [lobbyData, setLobbyData] = useState<LobbyData | null>(null);
  const [countdown, setCountdown] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [latency, setLatency] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('vocabflow_fav_games') || '["FOUR_SKILLS_ARENA"]');
    } catch {
      return ['FOUR_SKILLS_ARENA'];
    }
  });

  const toggleFavorite = (mode: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode];
      localStorage.setItem('vocabflow_fav_games', JSON.stringify(next));
      return next;
    });
  };

  const [customRooms, setCustomRooms] = useState<any[]>([]);
  const [roomsError, setRoomsError] = useState(false);
  const [customRoomsLoading, setCustomRoomsLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [createModalInitialType, setCreateModalInitialType] = useState<'PVP' | 'TIKTOK_LIVE'>('PVP');
  const [passwordModalData, setPasswordModalData] = useState<{
    isOpen: boolean;
    roomCode: string;
    roomTitle: string;
    gameMode: string;
    isLiveMode: boolean;
  } | null>(null);
  const [quickJoinCode, setQuickJoinCode] = useState<string>('');
  const [customRoomFilter, setCustomRoomFilter] = useState<string>('ALL');
  const [customRoomSearch, setCustomRoomSearch] = useState<string>('');
  const [roomCategoryTab, setRoomCategoryTab] = useState<'ALL' | 'BATTLE' | 'LIVE' | 'MY_ROOMS'>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem('vocabflow_room_view_mode') === 'grid' ? 'grid' : 'list';
    } catch {
      return 'list';
    }
  });
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 6;
  const [editingRoom, setEditingRoom] = useState<any | null>(null);
  const [detailsRoom, setDetailsRoom] = useState<any | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState<string | null>(null);

  useEffect(() => {
    if (!canPlay || (pendingAction !== 'create' && pendingAction !== 'live' && pendingAction !== 'mine')) return;
    if (pendingAction === 'mine') {
      setRoomCategoryTab('MY_ROOMS');
      setCurrentPage(1);
    } else {
      setCreateModalInitialType(pendingAction === 'live' ? 'TIKTOK_LIVE' : 'PVP');
      setIsCreateModalOpen(true);
    }
    setSearchParams(params => {
      const next = new URLSearchParams(params);
      next.delete('arenaAction');
      return next;
    }, { replace: true });
  }, [canPlay, pendingAction, setSearchParams]);

  const requestLobbyAction = (action: 'create' | 'live' | 'mine', reason: string) => {
    setSearchParams(params => {
      const next = new URLSearchParams(params);
      next.set('arenaAction', action);
      return next;
    }, { replace: true });
    if (!canPlay) promptLogin(reason);
  };

  const handleToggleViewMode = (mode: 'grid' | 'list') => {
    setViewMode(mode);
    try {
      localStorage.setItem('vocabflow_room_view_mode', mode);
    } catch (_) {}
  };

  const handleDeleteRoom = async (room: any, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Bạn có chắc chắn muốn xóa phòng "${room.title}" (#${room.roomCode}) không?`)) {
      return;
    }
    try {
      setIsDeletingRoom(room.roomCode);
      await api.delete(`/games/rooms/${room.roomCode}`);
      await fetchCustomRooms();
    } catch (err: any) {
      console.error('Failed to delete room:', err);
      alert(err?.response?.data?.message || 'Không thể xóa phòng. Vui lòng thử lại.');
    } finally {
      setIsDeletingRoom(null);
    }
  };

  const handleEditRoom = (room: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingRoom(room);
  };

  const handleReopenRoom = async (room: any) => {
    try {
      const response: any = await api.post(`/games/rooms/${encodeURIComponent(room.roomCode)}/reopen`);
      const reopened = response?.data?.data ?? response?.data;
      if (!reopened?.roomCode) throw new Error('Máy chủ chưa trả về mã phòng mới.');
      setDetailsRoom(null);
      await fetchCustomRooms();
      const query = new URLSearchParams({ mode: reopened.gameMode, lang: reopened.languageId });
      if (reopened.isLiveMode) query.set('type', 'live');
      navigate(`/games/room/${encodeURIComponent(reopened.roomCode)}?${query}`);
    } catch (error: any) {
      window.alert(error?.response?.data?.message || error?.message || 'Không thể mở lại sự kiện.');
    }
  };

  const languageId = activeLanguage.id;
  const roomsRequest = useRef<AbortController | null>(null);
  const fetchCustomRooms = useCallback(async () => {
    roomsRequest.current?.abort();
    const controller = new AbortController();
    roomsRequest.current = controller;

    try {
      setCustomRoomsLoading(true);
      const res: any = await api.get(roomCategoryTab === 'MY_ROOMS' ? '/games/rooms/mine' : '/games/rooms', {
        params: roomCategoryTab === 'MY_ROOMS' ? undefined : { languageId },
        signal: controller.signal,
      });
      let list: any = res;
      for (let depth = 0; depth < 4 && !Array.isArray(list); depth += 1) list = list?.data;
      if (controller.signal.aborted) return;
      if (!Array.isArray(list)) throw new Error('Danh sách phòng không hợp lệ.');
      setCustomRooms(list);
      setRoomsError(false);
    } catch (err) {
      if (!controller.signal.aborted) setRoomsError(true);
    } finally {
      if (!controller.signal.aborted) setCustomRoomsLoading(false);
    }
  }, [languageId, roomCategoryTab]);

  useEffect(() => {
    setCustomRooms([]);
    fetchCustomRooms();
    const interval = setInterval(fetchCustomRooms, 10000);
    return () => {
      roomsRequest.current?.abort();
      clearInterval(interval);
    };
  }, [fetchCustomRooms, user?.id]);

  useEffect(() => {
    fetchLobby();
    const interval = setInterval(fetchLobby, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateRoomSuccess = (room: any) => {
    setIsCreateModalOpen(false);
    const liveQuery = room.isLiveMode ? '&type=live' : '';
    navigate(`/games/room/${room.roomCode}?mode=${room.gameMode}&lang=${room.languageId || activeLanguage.id}${liveQuery}`);
  };

  const handleJoinCustomRoom = (room: any) => {
    const owner = user?.id && user.id === (room.hostUserId || room.host?.id);
    const watch = !owner && (room.isLiveMode || isGuest || !user);
    if (room.hasPassword && !owner) {
      setPasswordModalData({
        isOpen: true,
        roomCode: room.roomCode,
        roomTitle: room.title,
        gameMode: room.gameMode,
        isLiveMode: Boolean(room.isLiveMode),
      });
    } else {
      const liveQuery = room.isLiveMode ? '&type=live' : '';
      navigate(`/games/room/${room.roomCode}?mode=${room.gameMode}&lang=${room.languageId || activeLanguage.id}${liveQuery}${watch ? '&view=spectator' : ''}`);
    }
  };

  const handleQuickJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickJoinCode.trim()) return;
    const cleanCode = quickJoinCode.replace(/\s/g, '').toUpperCase();
    try {
      const response: any = await api.get(`/games/rooms/${encodeURIComponent(cleanCode)}`);
      const room = extractApiData(response, null);
      const owner = user?.id && user.id === (room?.hostUserId || room?.host?.id);
      const watch = !owner && (Boolean(room?.isLiveMode) || isGuest || !user);
      if (room?.hasPassword && !owner) {
        setPasswordModalData({ isOpen: true, roomCode: cleanCode, roomTitle: room.title || cleanCode, gameMode: room.gameMode, isLiveMode: Boolean(room.isLiveMode) });
        return;
      }
      const query = new URLSearchParams();
      if (room?.gameMode) query.set('mode', room.gameMode);
      if (room?.languageId) query.set('lang', room.languageId);
      if (room?.isLiveMode) query.set('type', 'live');
      if (watch) query.set('view', 'spectator');
      const queryString = query.toString();
      navigate(`/games/room/${encodeURIComponent(cleanCode)}${queryString ? `?${queryString}` : ''}`);
    } catch {
      navigate(`/games/room/${encodeURIComponent(cleanCode)}?view=spectator`);
    }
  };

  // Countdown timer tick
  const isCountingDown = countdown > 0;
  useEffect(() => {
    if (!isCountingDown) return;
    const timer = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCountingDown]);

  const fetchLobby = async () => {
    const t0 = Date.now();
    try {
      const res: any = await api.get('/games/lobby');
      const measuredLatency = Date.now() - t0;
      setLatency(measuredLatency);

      const data = extractApiData<LobbyData | null>(res, null);
      setLobbyData(data);
      setCountdown(data?.hoursStatus?.countdownSeconds ?? 0);
    } catch (err) {
      console.error('Failed to fetch game lobby:', err);
    } finally {
      setLoading(false);
    }
  };

  const formatCountdown = (totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleJoinGame = (gameMode: string) => {
    const targetRoom = `auto_${gameMode}`;
    const langParam = activeLanguage.id;
    navigate(`/games/room/${targetRoom}?mode=${gameMode}&lang=${langParam}`);
  };

  const isOpen = Boolean(lobbyData?.hoursStatus?.isOpen || lobbyData?.hoursStatus?.testMode);
  const nextGameTime = lobbyData?.hoursStatus?.nextGameTime;

  const showBattleRooms = () => {
    setRoomCategoryTab('BATTLE');
    setCurrentPage(1);
  };

  const activeCombatants = (lobbyData?.activeRooms ?? []).flatMap((room) =>
    room.players.map((player) => ({
      ...player, roomCode: room.roomCode, roomTitle: room.title, gameMode: room.gameMode,
    })),
  ).sort((a: any, b: any) => (b.score ?? 0) - (a.score ?? 0)).slice(0, 8);

  return (
    <div className="quiz-discovery space-y-8 pb-16">
      {/* Arena title, learning space and operating window */}
      <header className="learning-feature arena-feature arena-feature--discovery">
        <div className="arena-feature-copy">
          <p className="arena-feature-context">
            <CountryFlag languageId={activeLanguage.id} countryCode={activeLanguage.countryCode} size="xs" />
            {activeLanguage.name}
          </p>
          <h1>Đấu trường VocabFlow</h1>
          <p>Thử sức với quiz ngôn ngữ, đấu cùng bạn bè và ghi danh trên Bảng Vàng.</p>
          <div className="arena-feature-actions">
            <a href="#quiz-rooms" className="arena-action" onClick={showBattleRooms}>
              Tìm phòng đấu <ArrowRight size={16} aria-hidden="true" />
            </a>
            <Link to="/leaderboard" className="arena-action arena-action--secondary"><Trophy size={16} aria-hidden="true" /> Bảng Vàng</Link>
            <Link to="/games/ai-practice" className="arena-action arena-action--secondary"><Bot size={16} aria-hidden="true" /> Luyện với AI <span className="rounded bg-emerald-800 px-1.5 py-0.5 text-[9px] font-bold text-white">AI</span></Link>
            {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
              <Link to="/games/tiktok-live-test" className="arena-action arena-action--secondary"><TikTokLogo className="h-4 w-4" /> Kiểm tra kết nối TikTok thật</Link>
            )}
          </div>
        </div>
      </header>

      <section className="arena-live-standings" aria-labelledby="arena-live-standings-title">
        <div className="arena-live-standings-heading">
          <div><span className="arena-live-dot" /><h2 id="arena-live-standings-title">Đang thi đấu</h2><p>Những đấu sĩ đang tranh hạng trong các phòng trực tiếp.</p></div>
          <span className="arena-live-count">{activeCombatants.length} người chơi</span>
        </div>
        {activeCombatants.length ? <ol>{activeCombatants.map((player: any, index: number) => <li key={`${player.roomCode}-${player.userId}`}>
          <span className="arena-live-rank">{index + 1}</span>
          <span className="arena-live-avatar">{player.avatar ? <img src={player.avatar} alt="" /> : player.displayName?.slice(0, 1) || '?'}</span>
          <span className="arena-live-player"><strong>{player.displayName}</strong><small>{player.roomTitle}</small></span>
          <span className="arena-live-score">{(player.score ?? 0).toLocaleString()} <small>điểm</small></span>
          <Link to={`/games/room/${player.roomCode}`} aria-label={`Xem trận ${player.roomTitle}`}><Play size={16} /></Link>
        </li>)}</ol> : <p className="arena-live-empty">Chưa có bảng điểm trực tiếp. Mở một phòng đấu để tên các đấu sĩ xuất hiện tại đây.</p>}
      </section>

      <section className="arena-room-entry" aria-labelledby="room-entry-title">
        {/* Create and join rooms */}
        <div className="arena-room-entry-layout">
          <div>
            <h2 id="room-entry-title" className="font-semibold text-slate-900 dark:text-white">Đấu cùng bạn bè</h2>
            <p className="arena-room-entry-description mt-1 text-sm text-slate-600 dark:text-slate-300">Tạo phòng hoặc tham gia bằng mã mời.</p>
          </div>
          <div className="arena-room-entry-actions">
            <form onSubmit={handleQuickJoin} className="grid w-full max-w-sm grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <label className="grid min-w-0 gap-1 text-sm font-semibold">Mã phòng
                <span className="relative">
                  <Hash className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={quickJoinCode}
                    onChange={(e) => setQuickJoinCode(e.target.value.replace(/\s/g, '').toUpperCase())}
                    placeholder="Nhập mã mời"
                    maxLength={16}
                    autoCapitalize="characters"
                    aria-label="Mã phòng"
                    className="w-full min-h-11 rounded-xl learning-field border pl-9 pr-3 text-sm font-semibold uppercase text-slate-900 placeholder:normal-case dark:text-white"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={!quickJoinCode.trim()}
                className="min-h-11 shrink-0 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:bg-amber-200 dark:text-slate-950 dark:hover:bg-amber-100"
              >
                {isGuest || !user ? 'Xem màn đấu' : 'Tham gia phòng'}
              </button>
            </form>

            <button
              onClick={() => requestLobbyAction('create', 'Đăng nhập để tạo phòng đấu riêng')}
              className="arena-action arena-control"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Tạo phòng</span>
            </button>
          </div>
        </div>
      </section>

      {/* 4. Custom & Community Battle Rooms Section (PROMPT 1) */}
      <section id="quiz-rooms" className="arena-room-directory space-y-4" aria-labelledby="room-directory-title">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 id="room-directory-title" className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-500" />
              <span>Phòng đấu cộng đồng</span>
            </h2>
            <p className="arena-directory-description">
              Chọn phòng Battle để thi đấu hoặc phòng Live để theo dõi.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => requestLobbyAction('live', 'Đăng nhập để tổ chức TikTok Live')}
              className="arena-control flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold"
            >
              <TikTokColorLogo className="w-4 h-4" />
              <span>Tạo phòng Live</span>
            </button>
            <button
              onClick={fetchCustomRooms}
              className="grid h-11 w-11 place-items-center rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Làm mới danh sách phòng"
            >
              <RotateCw className={`w-4 h-4 ${customRoomsLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {roomsError && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">Chưa cập nhật được danh sách phòng. <button type="button" className="min-h-11 px-2 font-semibold underline" onClick={fetchCustomRooms}>Thử lại</button></p>}
        {/* Tabs, Search and Filter Controls */}
        <div className="space-y-3">
          {/* 1. Category Tabs & View Switcher */}
          <div className="arena-room-toolbar">
            {/* Category Tabs: Tất cả, Phòng Đấu, Phòng Live, Phòng của tôi */}
            {(() => {
              const allRooms = customRooms;
              const liveCount = allRooms.filter((r) => Boolean(r.isLiveMode)).length;
              const battleCount = allRooms.filter((r) => !r.isLiveMode).length;
              const myCount = user ? allRooms.filter((r) => r.host?.id === user.id || r.hostUserId === user.id).length : 0;

              return (
                <div className="arena-room-tabs">
                  <button
                    type="button"
                    onClick={() => { setRoomCategoryTab('ALL'); setCurrentPage(1); }}
                    aria-pressed={roomCategoryTab === 'ALL'}
                    className="flex items-center gap-1.5 font-semibold"
                  >
                    <span>Tất cả</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      {allRooms.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setRoomCategoryTab('BATTLE'); setCurrentPage(1); }}
                    aria-pressed={roomCategoryTab === 'BATTLE'}
                    className="flex items-center gap-1.5 font-semibold"
                  >
                    <span>Phòng Đấu</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold">
                      {battleCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { setRoomCategoryTab('LIVE'); setCurrentPage(1); }}
                    aria-pressed={roomCategoryTab === 'LIVE'}
                    className="flex items-center gap-1.5 font-semibold"
                  >
                    <TikTokLogo className="w-3 h-3 text-rose-500" />
                    <span>Phòng Live</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-rose-500/10 text-rose-500 font-semibold">
                      {liveCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => requestLobbyAction('mine', 'Đăng nhập để xem danh sách phòng của bạn')}
                    aria-pressed={roomCategoryTab === 'MY_ROOMS'}
                    className="flex items-center gap-1.5 font-semibold"
                  >
                    <span>Phòng của tôi</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold">
                      {myCount}
                    </span>
                  </button>
                </div>
              );
            })()}


          </div>

          {/* Search and Mode Filter Bar */}
          <div className="arena-room-filters">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[160px] sm:min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customRoomSearch}
                  onChange={(e) => {
                    setCustomRoomSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm tên hoặc mã phòng..."
                  aria-label="Tìm tên hoặc mã phòng"
                  className="w-full min-h-10 pl-9 pr-3 rounded-xl learning-field border text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400"
                />
              </div>

              <FilterSelect
                value={customRoomFilter}
                onChange={(val) => {
                  setCustomRoomFilter(String(val));
                  setCurrentPage(1);
                }}
                size="sm"
                options={[
                  { value: 'ALL', label: 'Tất cả chế độ' },
                  { value: 'CLASSIC_QUIZ', label: 'Đại Chiến Trắc Nghiệm' },
                  { value: 'SURVIVAL', label: 'Sinh Tồn 3 Mạng' },
                  { value: 'DUEL', label: 'Song Đấu 1vs1' },
                  { value: 'TEAM_BATTLE', label: 'Đại Chiến Bang Hội' },
                  { value: 'WORD_RUSH', label: 'Word Rush Giải Mã' },
                  { value: 'BOSS_ROUND', label: 'Vòng Đấu Trùm x2' },
                  { value: 'FINAL_SHOWDOWN', label: 'Chung Kết Quyết Đấu x3' },
                  { value: 'TRANSLATION_RUSH', label: 'Dịch Nhanh Song Ngữ' },
                  { value: 'LISTENING_RUSH', label: 'Luyện Nghe Bắt Âm' },
                ]}
              />
              {/* View Mode Toggle: Grid vs List */}
              <div className="arena-room-layout-switch">
                <button
                  type="button"
                  onClick={() => handleToggleViewMode('grid')}
                  className="grid place-items-center rounded-lg"
                  aria-pressed={viewMode === 'grid'}
                  title="Xem theo ô lưới"
                  aria-label="Xem theo ô lưới"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleViewMode('list')}
                  className="grid place-items-center rounded-lg"
                  aria-pressed={viewMode === 'list'}
                  title="Xem theo danh sách"
                  aria-label="Xem theo danh sách"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Custom Rooms Content (Grid or List with Pagination) */}
        {(() => {
          const allRooms = customRooms;
          const filtered = allRooms.filter((r) => {
            // Tab filter
            if (roomCategoryTab === 'LIVE' && !r.isLiveMode) return false;
            if (roomCategoryTab === 'BATTLE' && r.isLiveMode) return false;
            // Mode filter
            const matchesMode = customRoomFilter === 'ALL' || r.gameMode === customRoomFilter;

            // Search query
            const matchesSearch =
              !customRoomSearch ||
              r.title.toLowerCase().includes(customRoomSearch.toLowerCase()) ||
              r.roomCode.toLowerCase().includes(customRoomSearch.toLowerCase());

            return matchesMode && matchesSearch;
          }).sort((a, b) => {
            const priority = (room: any) => {
              const state = getRoomState(room).label;
              return state === 'Đang thi đấu' || state === 'Đang live' ? 0
                : state === 'Sắp bắt đầu' ? 1
                  : state === 'Chờ bắt đầu' || state === 'Chờ live' ? 2 : 3;
            };
            return priority(a) - priority(b) || Number(Boolean(b.isLiveMode)) - Number(Boolean(a.isLiveMode));
          });

          if (!customRooms.length && customRoomsLoading) {
            return <p className="arena-directory-description px-3 py-5" role="status">Đang tải danh sách phòng…</p>;
          }
          if (!customRooms.length && roomsError) return null;
          if (filtered.length === 0) {
            return (
              <div className="quiz-room-card arena-room-empty p-8 rounded-xl border text-center space-y-3">
                <Users className="w-10 h-10 text-slate-600 mx-auto" />
                <h3 className="text-sm font-black text-[var(--quiz-ink)]">
                  {roomCategoryTab === 'MY_ROOMS'
                    ? 'Bạn chưa tạo phòng đấu nào'
                    : 'Chưa có phòng đấu mở nào phù hợp'}
                </h3>
                <p className="text-xs text-[var(--quiz-muted)] max-w-sm mx-auto">
                  {customRoomFilter !== 'ALL' || customRoomSearch
                    ? 'Thử từ khóa khác hoặc chọn tất cả chế độ.'
                    : 'Tạo phòng mới và gửi mã mời cho bạn bè.'}
                </p>
                <button
                  type="button"
                  onClick={() => requestLobbyAction(
                    roomCategoryTab === 'LIVE' ? 'live' : 'create',
                    'Đăng nhập để tạo phòng',
                  )}
                  className="arena-action"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Tạo phòng</span>
                </button>
              </div>
            );
          }

          const totalPages = Math.ceil(filtered.length / pageSize) || 1;
          const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
          const startIndex = (validCurrentPage - 1) * pageSize;
          const paginatedRooms = filtered.slice(startIndex, startIndex + pageSize);

          return (
            <div className="space-y-4">
              {/* VIEW 1: GRID VIEW */}
              {viewMode === 'grid' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {paginatedRooms.map((room) => {
                    const isHost = Boolean(user && (room.host?.id === user.id || room.hostUserId === user.id));

                    return (
                      <div
                        key={room.id || room.roomCode}
                        data-live={room.isLiveMode}
                        className="quiz-room-card quiz-room-card-grid relative p-4 rounded-xl border transition-colors space-y-3 flex flex-col justify-between"
                      >
                        {isHost && <div className="absolute right-2 top-2 z-20"><RoomOwnerMenu onConfigure={(e) => handleEditRoom(room, e)} onDetails={() => setDetailsRoom(room)} onReopen={() => handleReopenRoom(room)} onDelete={(e) => handleDeleteRoom(room, e)} canEdit={canConfigureRoom(room)} canReopen={['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(String(room.status).toUpperCase())} deleting={isDeletingRoom === room.roomCode} /></div>}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between pr-12">
                            <div className="flex items-center gap-2">
                              <span className="arena-room-code text-xs font-bold px-2 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                                #{room.roomCode}
                              </span>
                              {room.hasPassword && (
                                <span
                                  className="p-1 rounded-md bg-amber-500/10 text-amber-500 border border-amber-500/20 text-xs"
                                  title="Phòng có mật khẩu bảo vệ"
                                >
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                              {room.isLiveMode && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-500/15 text-rose-400 border border-rose-500/30 text-xs font-black"
                                  title="Phòng đấu Live"
                                >
                                  <TikTokLogo className="w-2.5 h-2.5" />
                                  <span>LIVE</span>
                                </span>
                              )}
                              <RoomStateBadge room={room} />
                              {room.languageId && (
                                <CountryFlag languageId={room.languageId} size="xs" />
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold text-slate-400">
                                {room.playerCount ?? room.participants?.length ?? 0}
                                {!room.isLiveMode && `/${room.maxPlayers || 8}`} người
                              </span>
                            </div>
                          </div>

                          <h3 className="text-sm font-black text-slate-900 dark:text-white line-clamp-1">
                            {room.title}
                          </h3>

                          {room.description && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                              {room.description}
                            </p>
                          )}

                          {/* Metadata tags */}
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {room.gameMode === 'CLASSIC_QUIZ'
                                ? 'Trắc Nghiệm'
                                : room.gameMode === 'SURVIVAL'
                                  ? 'Sinh Tồn 3 Mạng'
                                  : room.gameMode === 'DUEL'
                                    ? 'Song Đấu 1vs1'
                                    : room.gameMode === 'TEAM_BATTLE'
                                      ? 'Bang Hội'
                                      : room.gameMode === 'WORD_RUSH'
                                        ? 'Word Rush'
                                        : room.gameMode === 'BOSS_ROUND'
                                          ? 'Đấu Trùm x2'
                                          : room.gameMode === 'FINAL_SHOWDOWN'
                                            ? 'Chung Kết x3'
                                            : room.gameMode === 'TRANSLATION_RUSH'
                                              ? 'Dịch Nhanh'
                                              : room.gameMode === 'LISTENING_RUSH'
                                                ? 'Luyện Nghe'
                                                : 'Đấu Trường'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {room.questionCount || 10} câu
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {room.roundDurationSec || 15}s
                            </span>
                          </div>

                          {/* Host avatar & name */}
                          {room.host && (
                            <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                              <div className="w-5 h-5 rounded-full bg-indigo-500/30 text-indigo-300 flex items-center justify-center text-xs font-bold overflow-hidden">
                                {room.host.avatar ? (
                                  <img src={room.host.avatar} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  room.host.displayName?.[0] || 'H'
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 font-semibold truncate">
                                Chủ phòng: {room.host.displayName || 'Learner'} {isHost && '(Bạn)'}
                              </span>
                            </div>
                          )}
                        </div>

                        <button type="button" onClick={() => handleJoinCustomRoom(room)} className="arena-room-link w-full justify-center">
                            <span>{isHost ? 'Mở phòng' : room.isLiveMode || isGuest || !user ? 'Xem màn đấu' : 'Tham gia phòng'}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* VIEW 2: LIST VIEW */}
              {viewMode === 'list' && (
                <div className="arena-room-list">
                  {paginatedRooms.map((room) => {
                    const isHost = Boolean(user && (room.host?.id === user.id || room.hostUserId === user.id));

                    return (
                      <div
                        key={room.id || room.roomCode}
                        data-live={room.isLiveMode}
                        className="quiz-room-card arena-room-row relative p-3.5 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        {isHost && <div className="absolute right-2 top-2 z-20"><RoomOwnerMenu onConfigure={(e) => handleEditRoom(room, e)} onDetails={() => setDetailsRoom(room)} onReopen={() => handleReopenRoom(room)} onDelete={(e) => handleDeleteRoom(room, e)} canEdit={canConfigureRoom(room)} canReopen={['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(String(room.status).toUpperCase())} deleting={isDeletingRoom === room.roomCode} /></div>}
                        {/* Left: Code, Info */}
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="arena-room-code text-xs font-bold px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                              #{room.roomCode}
                            </span>
                            {room.languageId && (
                              <CountryFlag languageId={room.languageId} size="xs" />
                            )}
                          </div>

                          <div className={`min-w-0 flex-1 space-y-1 ${isHost ? 'sm:pr-12' : ''}`}>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                                {room.title}
                              </h3>
                              {room.hasPassword && (
                                <span className="p-0.5 rounded bg-amber-500/10 text-amber-500 text-[11px]" title="Có mật khẩu">
                                  <Lock className="w-3 h-3" />
                                </span>
                              )}
                              {room.isLiveMode && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-400 text-[11px] font-black">
                                  <TikTokLogo className="w-2.5 h-2.5" />
                                  <span>LIVE</span>
                                </span>
                              )}
                              <RoomStateBadge room={room} />
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold">
                                {room.gameMode === 'CLASSIC_QUIZ'
                                  ? 'Trắc Nghiệm'
                                  : room.gameMode === 'SURVIVAL'
                                    ? 'Sinh Tồn 3 Mạng'
                                    : room.gameMode === 'DUEL'
                                      ? 'Song Đấu 1vs1'
                                      : room.gameMode === 'TEAM_BATTLE'
                                        ? 'Bang Hội'
                                        : room.gameMode === 'WORD_RUSH'
                                          ? 'Word Rush'
                                          : room.gameMode === 'BOSS_ROUND'
                                            ? 'Đấu Trùm x2'
                                            : room.gameMode === 'FINAL_SHOWDOWN'
                                              ? 'Chung Kết x3'
                                              : room.gameMode === 'TRANSLATION_RUSH'
                                                ? 'Dịch Nhanh'
                                                : 'Đấu Trường'}
                              </span>
                              <span>•</span>
                              <span>{room.questionCount || 10} câu</span>
                              <span>•</span>
                              <span>{room.roundDurationSec || 15}s</span>
                              {room.host && (
                                <>
                                  <span>•</span>
                                  <span className="truncate">Chủ phòng: {room.host.displayName || 'Learner'} {isHost && '(Bạn)'}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: Player count & Actions */}
                        <div className="arena-room-row-actions flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                          <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {room.playerCount ?? room.participants?.length ?? 0}
                            {!room.isLiveMode && `/${room.maxPlayers || 8}`} người
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleJoinCustomRoom(room)}
                              className="arena-room-link"
                            >
                              <span>{isHost ? 'Mở phòng' : room.isLiveMode || isGuest || !user ? 'Xem màn đấu' : 'Tham gia phòng'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PAGINATION CONTROLS */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Hiển thị {startIndex + 1} - {Math.min(startIndex + pageSize, filtered.length)} trên tổng số {filtered.length} phòng
                  </span>

                  <div className="flex items-center gap-1.5 self-center sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={validCurrentPage <= 1}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Trang trước"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`min-w-8 h-8 px-2 rounded-lg font-bold text-xs transition cursor-pointer ${
                          page === validCurrentPage
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={validCurrentPage >= totalPages}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-40 transition cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Trang tiếp"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* 3. Tonights Games Schedule Matrix */}
      <section className="arena-schedule space-y-4" aria-labelledby="arena-schedule-title">
        <div className="arena-schedule-heading">
          <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-500" />
            <span id="arena-schedule-title">Lịch đấu hôm nay</span>
          </h2>
          <div className="flex flex-wrap items-center justify-end gap-2 text-sm text-slate-600 dark:text-slate-300">
            {loading ? <span role="status">Đang tải lịch đấu…</span> : !lobbyData ? <span role="alert">Chưa tải được lịch đấu.</span> : (
              <>
                <span className="tabular-nums">{isOpen ? 'Đang mở' : nextGameTime ? `Mở lúc ${nextGameTime} · còn ${formatCountdown(countdown)}` : `Mở sau ${formatCountdown(countdown)}`}</span>
                {latency != null && <span className="arena-latency">Độ trễ {latency} ms</span>}
              </>
            )}
          </div>
          {user && !isGuest && isOpen && (
            <button type="button" onClick={() => handleJoinGame(favorites[0] || 'FOUR_SKILLS_ARENA')}
              className="min-h-11 rounded-lg px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-slate-800">
              Chơi lại nhanh
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {lobbyData?.schedule?.map((item) => (
            <div
              key={item.gameMode}
              className="quiz-room-card arena-scheduled-match p-4 rounded-xl border space-y-3 flex flex-col justify-between relative"
            >
              {/* Favorite Heart Button */}
              <button
                onClick={(e) => toggleFavorite(item.gameMode, e)}
                className={`absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-lg border transition focus-visible:ring-2 focus-visible:ring-indigo-500 ${favorites.includes(item.gameMode)
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                    : 'bg-slate-800/40 border-slate-700/60 text-slate-400 hover:text-white'
                  }`}
                aria-pressed={favorites.includes(item.gameMode)}
                title={favorites.includes(item.gameMode) ? 'Bỏ yêu thích' : 'Lưu vào game yêu thích'}
              >
                <Heart className={`w-3.5 h-3.5 ${favorites.includes(item.gameMode) ? 'fill-current' : ''}`} />
              </button>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 pr-11">
                  <span className="text-xs tabular-nums font-bold px-2.5 py-0.5 rounded-lg bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    {item.scheduleTime} ({item.durationMinutes}m)
                  </span>
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    ×{item.scoreMultiplier} điểm
                  </span>
                </div>

                <h3 className="text-base font-black text-slate-900 dark:text-white">
                  {item.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium line-clamp-2">
                  {item.gameMode === 'TRANSLATION_RUSH'
                    ? t('games.translationRush.multilingualDesc', 'Dịch nhanh từ vựng theo ngôn ngữ đang học.')
                    : item.gameMode === 'WORD_BLITZ'
                      ? t('games.wordBlitz.desc', 'Phản xạ tìm từ đồng nghĩa, trái nghĩa cấp tốc.')
                      : item.gameMode === 'SENTENCE_SPRINT'
                        ? t('games.sentenceSprint.desc', 'Sáng tạo câu hoàn chỉnh chuẩn ngữ cảnh.')
                        : item.gameMode === 'MISSING_WORD'
                          ? t('games.missingWord.desc', 'Điền từ khuyết chính xác vào câu.')
                          : item.gameMode === 'LISTENING_RUSH'
                            ? t('games.listeningRush.desc', 'Nghe audio chuẩn và gõ lại câu chính xác.')
                            : t('games.synonymBattle.desc', 'Đấu trí tìm từ đồng nghĩa.')}
                </p>

                <div className="flex items-center gap-3 text-[11px] text-slate-500 font-medium pt-1">
                  <span>{item.questionCount} câu hỏi/trận</span>
                  <span>•</span>
                  <span className="uppercase font-bold">{item.difficulty}</span>
                </div>
              </div>

              <button
                onClick={() => handleJoinGame(item.gameMode)}
                disabled={!isOpen}
                className={`w-full min-h-11 py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition ${isOpen
                    ? 'arena-room-link'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                  }`}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {isOpen
                    ? 'Vào thi đấu'
                    : 'Chưa đến giờ đấu'}
                </span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Modals */}
      <CreateCustomRoomModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onRoomCreated={handleCreateRoomSuccess}
        initialRoomType={createModalInitialType}
      />

      <RoomEventDetailsModal room={detailsRoom} onClose={() => setDetailsRoom(null)} onReopen={handleReopenRoom} />

      {editingRoom && <CreateCustomRoomModal
        key={editingRoom.roomCode}
        initialRoomType={editingRoom.isLiveMode ? 'TIKTOK_LIVE' : 'PVP'}
        isOpen={Boolean(editingRoom)}
        room={editingRoom}
        onClose={() => setEditingRoom(null)}
        onRoomCreated={() => {
          setEditingRoom(null);
          fetchCustomRooms();
        }}
      />}

      {passwordModalData && (
        <EnterRoomPasswordModal
          isOpen={passwordModalData.isOpen}
          roomCode={passwordModalData.roomCode}
          roomTitle={passwordModalData.roomTitle}
          onClose={() => setPasswordModalData(null)}
          onSuccess={(code, roomPassword) => {
            const mode = passwordModalData.gameMode;
            const liveQuery = passwordModalData.isLiveMode ? '&type=live&view=spectator' : '';
            setPasswordModalData(null);
            navigate(`/games/room/${code}?mode=${mode}${liveQuery}`, { state: { roomPassword } });
          }}
        />
      )}
    </div>
  );
};

export default GameLobbyPage;

