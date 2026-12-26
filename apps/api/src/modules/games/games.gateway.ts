import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Logger, OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { createHash } from 'node:crypto';
import { normalizeLiveAnswer, roundDeadline, type GameRoom, type LiveQuizPhase, type QuizRoomSettings, type RoomPlayer } from './game-room.manager';
import { CustomRoomsService, getSystemPresetRooms, isStoredLiveRoom } from './custom-rooms.service';
import { GamesService } from './games.service';
import { QuestionProviderService } from './question-provider.service';
import { LiveIntegrationService } from './live-integration/live-integration.service';
import { TikTokLiveAdapter } from './live-integration/tiktok-live.adapter';
import { LiveProviderType } from './live-integration/live-adapter.interface';
import { DeviceStatus, GameModeType } from '@prisma/client';

interface JoinRoomRequest {
  roomCode: string;
  displayName: string;
  avatar: string;
  spectator?: boolean;
  password?: string;
  languageId?: string;
  guestKey?: string;
}

function isRoomSessionOrigin(origin?: string): boolean {
  if (!origin) return true;
  if ([process.env.CLIENT_URL, process.env.STUDENT_CLIENT_URL, 'https://app.vocalflow.site', 'capacitor://localhost'].includes(origin)) return true;
  return ['http://localhost:3000', 'http://localhost:4000', 'https://localhost', 'http://localhost'].includes(origin)
    || (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
}

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => callback(null, isRoomSessionOrigin(origin)),
    credentials: true,
  },
})
export class GamesGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(GamesGateway.name);
  private scheduleTimer?: NodeJS.Timeout;
  private lastScheduledDay?: string;
  private finalResults = new WeakMap<GameRoom, ReturnType<GamesGateway['buildFinalResult']>>();
  private roomTimers = new Map<string, NodeJS.Timeout>();
  private liveSettlements = new WeakMap<GameRoom, Promise<unknown>>();

  constructor(
    private readonly gamesService: GamesService,
    private readonly questionProvider: QuestionProviderService,
    private readonly liveIntegration: LiveIntegrationService,
    private readonly tiktokAdapter: TikTokLiveAdapter,
    private readonly jwt: JwtService,
    private readonly customRooms: CustomRoomsService,
  ) {}

  afterInit(server: Server) {
    this.scheduleTimer = setInterval(() => {
      const now = Date.now();
      for (const room of this.gamesService.roomManager.getActiveRooms()) {
        if (room.quizSettings?.endsAt && room.quizSettings.endsAt <= now && !room.editingQuiz) {
          void this.finishGame(room.roomCode);
        }
      }
      void this.startScheduledEvent().catch((error) => this.logger.error('Không thể khởi động đấu trường định kỳ', error));
    }, 1000);
    this.scheduleTimer.unref();
    this.logger.log('Games WebSocket Gateway initialized for Realtime Battles & Live Integration');

    this.tiktokAdapter.onStatus((code, result) => {
      this.server.to(`game_room_${code}`).emit('live_status_changed', result);
    });

    // Subscribe to live comments from TikTok Live & Mock adapters
    this.liveIntegration.onLiveComment(async (event) => {
      const code = event.roomCode.toUpperCase();
      const room = this.gamesService.roomManager.getRoom(code);
      if (!room || room.status === 'FINISHED') return;

      const provider = room.liveProvider ?? 'TIKTOK_LIVE';
      if (!room.isLiveMode || provider !== event.provider || (provider === 'TIKTOK_LIVE' && !event.verifiedTikTok)) return;

      const inRound = room.status === 'IN_ROUND' && Date.now() < roundDeadline(room);
      const result = inRound ? this.gamesService.roomManager.submitLiveComment(code, event) : { status: 'chat_only' as const };

      const accepted = (result as any)?.status === 'accepted';
      const commenterRanking = accepted ? this.getLiveRanking(code) : undefined;
      const comment = {
        eventId: event.eventId,
        username: event.username,
        displayName: event.displayName,
        avatarUrl: event.avatarUrl,
        commentText: event.commentText,
        timestamp: event.timestamp || Date.now(),
        round: room.currentRound,
        accepted,
        answer: accepted ? (result as any).answer : (event.parsedOption || undefined),
        scoreAdded: undefined,
        liveOptionVotes: accepted ? room.liveOptionVotes : undefined,
        liveTop3: undefined,
        commenterRanking,
        roundAnswerCount: room.roundAnswerCount,
        correctCommentersCount: undefined,
      };
      const { commenterRanking: _ranking, liveTop3: _winners, liveOptionVotes: _votes, ...entry } = comment;
      room.recentComments = [entry, ...(room.recentComments ?? []).slice(0, 49)];
      this.server.to(`game_room_${code}`).emit('live_comment_received', comment);

    });
  }

  onModuleDestroy() {
    clearInterval(this.scheduleTimer);
    for (const timer of this.roomTimers.values()) clearTimeout(timer);
    this.roomTimers.clear();
  }

  private async startScheduledEvent() {
    if (!this.gamesService.getOperatingHoursStatus().serverTime.startsWith('19:00:')) return;
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short' }).format(new Date());
    if (this.lastScheduledDay === day) return;
    this.lastScheduledDay = day;
    const configs = await this.gamesService.getGameSchedule();
    const languages = ['en', 'zh', 'ja', 'ko', 'de', 'fr', 'es', 'th', 'vi'];
    await Promise.allSettled(configs.flatMap(({ gameMode }) => languages.map(async (languageId) => {
      try {
        const room = await this.gamesService.createScheduledRoom(gameMode, languageId);
        this.scheduleGameStart(room.roomCode, 3);
      } catch (error) {
        this.logger.error(`Không thể mở đấu trường ${gameMode}/${languageId}`, error);
      }
    })));
  }

  handleConnection(client: Socket) {
    // Client connected
  }

  private async authenticate(client: Socket): Promise<string | null> {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (!secret) return null;
    try {
      const cookie = isRoomSessionOrigin(client.handshake.headers.origin)
        ? client.handshake.headers.cookie?.match(/(?:^|;\s*)token=([^;]+)/)?.[1]
        : undefined;
      const token = client.handshake.auth?.token || (cookie && decodeURIComponent(cookie));
      if (typeof token !== 'string') return null;
      const { sub } = await this.jwt.verifyAsync<{ sub: string }>(token, { secret, algorithms: ['HS256'] });
      if (typeof sub !== 'string' || !sub) return null;
      const user = await this.gamesService.prisma.user.findUnique({
        where: { id: sub },
        select: { status: true, refreshToken: true },
      });
      if (user?.status !== 'ACTIVE' || !user.refreshToken) return null;
      const deviceId = client.handshake.auth?.deviceId;
      if (typeof deviceId === 'string' && deviceId) {
        const device = await this.gamesService.prisma.userDevice.findUnique({
          where: { userId_deviceId: { userId: sub, deviceId } },
          select: { isAllowed: true, status: true },
        });
        if (device && (!device.isAllowed || device.status === DeviceStatus.BLOCKED)) return null;
      }
      return sub;
    } catch {
      return null;
    }
  }

  private isHost(client: Socket, code: string): boolean {
    const room = this.gamesService.roomManager.getRoom(code);
    const player = room?.players.get(client.data.userId);
    return client.data.roomCode === code && player?.socketId === client.id && player.isHost === true;
  }

  private hostDenied() {
    return { status: 'error', message: 'Chỉ chủ phòng có quyền thực hiện.' };
  }

  private clearTimer(key: string) {
    clearTimeout(this.roomTimers.get(key));
    this.roomTimers.delete(key);
  }

  private broadcastViewerCount(roomCode: string) {
    const count = this.server.sockets.adapter.rooms.get(`game_spectators_${roomCode}`)?.size ?? 0;
    this.server.to(`game_room_${roomCode}`).emit('room:viewer_count', { count });
  }

  handleDisconnect(client: Socket) {
    const userId = client.data?.userId;
    const roomCode = client.data?.roomCode;
    if (roomCode && !userId) this.broadcastViewerCount(roomCode);
    if (roomCode && userId &&
        this.gamesService.roomManager.getRoom(roomCode)?.players.get(userId)?.socketId === client.id) {
      this.gamesService.roomManager.removePlayer(roomCode, userId);
      this.server.to(`game_room_${roomCode}`).emit('player_left', { userId });
      this.server.to(`game_room_${roomCode}`).emit('room:player_left', { userId });
      this.broadcastRanking(roomCode);
    }
  }

  /**
   * Ping - Pong latency diagnostic
   */
  @SubscribeMessage('ping_latency')
  handlePingLatency(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { clientTime: number; roomCode?: string; userId?: string },
  ) {
    const serverTime = Date.now();
    const roundTrip = serverTime - (data.clientTime || serverTime);
    if (client.data.roomCode && client.data.userId) {
      this.gamesService.roomManager.updateLatency(client.data.roomCode, client.data.userId, roundTrip);
    }
    return { clientTime: data.clientTime, serverTime, latencyMs: roundTrip };
  }

  /**
   * Player joins or creates an automatic game room
   */
  @SubscribeMessage('join_game')
  async handleJoinGame(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      gameMode: GameModeType;
      userId: string;
      displayName: string;
      avatar: string;
      languageId?: string;
    },
  ) {
    const userId = await this.authenticate(client);
    if (!userId) return { status: 'error', message: 'Vui lòng đăng nhập lại để tham gia.' };
    if (!this.gamesService.getOperatingHoursStatus().isOpen) {
      return { status: 'error', message: 'Sự kiện mở lúc 19:00 (GMT+7).' };
    }
    try {
      const mode = data.gameMode || GameModeType.TRANSLATION_RUSH;
      const lang = data.languageId || 'en';
      const { room, player } = await this.gamesService.joinOrCreateRoom(
        mode,
        userId,
        data.displayName,
        data.avatar,
        client.id,
        lang,
      );

      client.data.userId = userId;
      client.data.roomCode = room.roomCode;
      client.join(`game_room_${room.roomCode}`);

      // Notify player
      client.emit('joined_game_room', {
        roomCode: room.roomCode,
        gameMode: room.gameMode,
        title: room.title,
        status: room.status,
        currentRound: room.currentRound,
        totalRounds: room.totalRounds,
        languageId: room.languageId,
        createdAt: room.createdAt,
        player,
        ranking: this.gamesService.roomManager.getLeaderboard(room.roomCode),
      });

      // Broadcast to room
      this.server.to(`game_room_${room.roomCode}`).emit('player_joined', {
        player,
        totalPlayers: room.players.size,
        ranking: this.gamesService.roomManager.getLeaderboard(room.roomCode),
      });

      // If room is in WAITING state and has >= 1 player, trigger automatic starting countdown (5 seconds)
      if (room.status === 'WAITING' && this.gamesService.getOperatingHoursStatus().testMode && !this.roomTimers.has(`start_${room.roomCode}`)) {
        this.scheduleGameStart(room.roomCode, 5);
      }

      if (player && !room.isLiveMode) client.emit('room:battle_history', this.getBattleHistory(room, player));
      if (room.status === 'FINISHED') client.emit('game_finished', this.getFinalResult(room));
      else if (room.exam) this.emitExamSnapshot(client, room);

      // If user rejoined an IN_ROUND game, send current question state immediately
      if ((room.status === 'IN_ROUND' || room.status === 'PAUSED') && room.currentQuestion) {
        const deadlineAt = roundDeadline(room);
        const remainingSec = Number.isFinite(deadlineAt) ? Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)) : null;
        client.emit('round_started', {
          round: room.currentRound,
          isLiveMode: room.isLiveMode,
          liveOptionVotes: room.liveOptionVotes ?? {},
          liveTop3: this.visibleLiveAwards(room),
          totalRounds: room.totalRounds,
          question: this.publicQuestion(room.currentQuestion),
          durationSec: room.roundDurationSec,
          recentComments: room.recentComments,
          remainingSec,
          serverTime: Date.now(),
          deadlineAt: Number.isFinite(roundDeadline(room)) ? roundDeadline(room) : null,
          untimed: !room.isLiveMode && room.quizSettings?.roundUntimed,
          alreadyAnswered: player?.lastAnsweredRound === room.currentRound,
          roundAnswerCount: room.roundAnswerCount,
          totalParticipants: room.players.size,
        });
        if (room.status === 'PAUSED') client.emit('room:game_paused', { remainingSec: room.remainingOnPause ?? 0 });
      } else if (room.status === 'ROUND_SUMMARY' && room.currentQuestion) {
        const inAppRanking = this.getVisibleBattleRanking(room.roomCode);
        const commenterRanking = this.getLiveRanking(room.roomCode);
        client.emit('round_started', {
          round: room.currentRound,
          isLiveMode: room.isLiveMode,
          liveOptionVotes: room.liveOptionVotes ?? {},
          liveTop3: this.visibleLiveAwards(room),
          totalRounds: room.totalRounds,
          question: this.publicQuestion(room.currentQuestion),
          durationSec: room.roundDurationSec,
          recentComments: room.recentComments,
          remainingSec: 0,
        });
        client.emit('round_ended', {
          round: room.currentRound,
          ...this.getRoundReveal(room),
          ranking: inAppRanking,
          inAppRanking,
          commenterRanking,
          roundAnswerCount: room.roundAnswerCount,
          totalParticipants: room.players.size,
        });
      }

      return { status: 'success', roomCode: room.roomCode };
    } catch (err: any) {
      this.logger.error(`Error in handleJoinGame: ${err.message}`);
      return { status: 'error', message: err.message };
    }
  }

  /**
   * Player joins custom user-created room (supports both event names)
   */
  @SubscribeMessage('join_custom_room')
  handleLegacyJoinCustomRoom(@ConnectedSocket() client: Socket, @MessageBody() data: JoinRoomRequest) {
    return this.handleJoinCustomRoom(client, data);
  }

  @SubscribeMessage('room:join_custom')
  async handleJoinCustomRoom(@ConnectedSocket() client: Socket, @MessageBody() data: JoinRoomRequest) {
    try {
      const code = typeof data?.roomCode === 'string' ? data.roomCode.trim().toUpperCase() : '';
      if (!/^[A-Z0-9_-]{1,64}$/.test(code)) return { status: 'error', message: 'Mã phòng không hợp lệ.' };
      let room = this.gamesService.roomManager.getRoom(code);
      const [authenticatedUserId, dbRoom] = await Promise.all([
        this.authenticate(client),
        this.gamesService.prisma.customGameRoom.findUnique({ where: { roomCode: code } }),
      ]);
      const targetLang = (data.languageId || 'en').toLowerCase().trim();
      const codeLanguage = code.split('-', 1)[0].toLowerCase();
      const supportedLanguages = ['zh', 'ja', 'ko', 'en', 'de', 'fr', 'es', 'th', 'vi'];
      const presetLanguage = supportedLanguages.includes(codeLanguage) ? codeLanguage : targetLang;
      const preset = getSystemPresetRooms(presetLanguage).find((candidate) => candidate.roomCode === code);
      const isGuestLiveRoom = !preset && !dbRoom && /^LIVE-[23456789A-HJ-NP-Z]{4,10}$/.test(code);
      const isLiveRoom = room?.isLiveMode ?? preset?.isLiveMode
        ?? (dbRoom ? isStoredLiveRoom(dbRoom) : isGuestLiveRoom);
      const requestedSpectator = data.spectator === true;
      if (!authenticatedUserId && !isLiveRoom && !requestedSpectator) {
        return { status: 'error', message: 'Vui lòng đăng nhập lại để tham gia.' };
      }

      const guestIdentity = typeof data.guestKey === 'string' && /^[0-9a-f]{64}$/.test(data.guestKey)
        ? createHash('sha256').update(code).update(data.guestKey).digest('hex')
        : client.id;
      const userId = authenticatedUserId ?? `anon_${guestIdentity}`;
      const knownHostId = room?.hostUserId ?? dbRoom?.hostUserId;
      const isOwner = dbRoom?.hostUserId === userId;
      // Only the host participates through the app in Live. Viewers answer through TikTok.
      let spectator = requestedSpectator || (isLiveRoom && (
        !authenticatedUserId || Boolean(knownHostId && knownHostId !== authenticatedUserId)
      ));
      if (spectator && !authenticatedUserId && (isGuestLiveRoom || (dbRoom && dbRoom.visibility !== 'PUBLIC'))) {
        return { status: 'error', message: 'Phòng này không mở cho khách xem.' };
      }
      const storedSettings = dbRoom?.quizSettings as QuizRoomSettings | null;
      if (spectator && !isOwner && !isLiveRoom && storedSettings?.allowSpectators === false) {
        return { status: 'error', message: 'Chủ phòng đã tắt chế độ xem.' };
      }
      if (dbRoom?.passwordHash && !isOwner && !room?.players.has(userId) &&
          !(typeof data.password === 'string' && await this.customRooms.verifyPassword(code, data.password))) {
        return { status: 'error', message: 'Cần mật khẩu phòng.' };
      }

      if (!room && dbRoom?.status === 'COMPLETED' && dbRoom.quizResult) {
        const storedResult = dbRoom.quizResult as unknown as {
          final?: ReturnType<GamesGateway['buildFinalResult']>;
          reviews?: Record<string, ReturnType<GamesGateway['getBattleHistory']>>;
        };
        client.emit('room:joined_success', {
          roomCode: code, title: dbRoom.title, status: 'FINISHED', languageId: dbRoom.languageId,
          isLiveMode: isLiveRoom, isSpectator: spectator, totalRounds: dbRoom.questionCount, players: [],
        });
        if (!spectator && storedResult.reviews?.[userId]) {
          client.emit('room:battle_history', storedResult.reviews[userId]);
        }
        client.emit('game_finished', storedResult.final ?? dbRoom.quizResult);
        return { status: 'success', roomCode: code };
      }
      if (dbRoom && ['COMPLETED', 'EXPIRED', 'CANCELLED'].includes(dbRoom.status) && !room) {
        return { status: 'error', message: 'Phòng đã đóng.' };
      }

      if (!room && preset?.isLiveMode && spectator) {
        const results = this.gamesService.prisma.tikTokMatchResult;
        const latest = await results.findFirst({ where: { roomCode: code }, orderBy: { finishedAt: 'desc' } });
        if (latest) {
          const archived = await results.findMany({
            where: { roomCode: code, finishedAt: latest.finishedAt },
            orderBy: [{ score: 'desc' }, { speedPlacements: 'desc' }, { correctCount: 'desc' }, { username: 'asc' }],
          });
          if (!this.gamesService.roomManager.getRoom(code)) {
            client.emit('room:joined_success', {
              roomCode: code, title: preset.title, status: 'FINISHED', languageId: preset.languageId,
              isLiveMode: true, isSpectator: true, totalRounds: preset.questionCount, players: [],
            });
            client.emit('game_finished', {
              roomCode: code, ranking: [], totalParticipants: archived.length, finishedAt: latest.finishedAt.getTime(),
              commenterRanking: archived.map(({ username, displayName, avatar, score, correctCount, speedPlacements }, index) =>
                ({ userId: `tt_${username}`, username, displayName, avatar, rank: index + 1, score, correctCount, speedPlacements })),
            });
            return { status: 'success', roomCode: code };
          }
          room = this.gamesService.roomManager.getRoom(code);
        }
      }

      if (!room) {
        if (preset) {
          const effectiveLang = preset.languageId || targetLang;
          const questions = await this.questionProvider.getQuestionsForRoom(
            preset.sourceType,
            undefined,
            preset.questionCount,
            preset.gameMode,
            effectiveLang,
          );
          const roundDuration = preset.roundDurationSec || 12;
          room = this.gamesService.roomManager.createRoom(
            preset.roomCode,
            preset.gameMode,
            preset.title,
            questions,
            roundDuration,
            effectiveLang,
            preset.isLiveMode,
            preset.allowLateJoin,
          );
          // The first participating player hosts a preset room.
        } else if (isGuestLiveRoom) {
          const effectiveLang = targetLang || 'en';
          const questions = await this.questionProvider.getQuestionsForRoom(
            'SYSTEM_PRESET',
            undefined,
            10,
            GameModeType.CLASSIC_QUIZ,
            effectiveLang,
          );
          room = this.gamesService.roomManager.createRoom(
            code,
            GameModeType.CLASSIC_QUIZ,
            'Phòng Đấu Trường TikTok Live',
            questions,
            15,
            effectiveLang,
            true,
            true,
          );
        } else {
          // 2. Fallback: load room from DB if not yet in memory
          if (!dbRoom) {
            return { status: 'error', message: 'Phòng thi đấu không tồn tại.' };
          }

          const effectiveDbLang = dbRoom.languageId || targetLang || 'en';
          const questions = (dbRoom.quizQuestions as unknown as GameRoom['questions'] | null)
            ?? await this.questionProvider.getQuestionsForRoom(
            dbRoom.sourceType,
            dbRoom.sourceId,
            dbRoom.questionCount || 10,
            dbRoom.gameMode,
            effectiveDbLang,
            dbRoom.hostUserId,
          );
          const dbDuration = dbRoom.roundDurationSec || 12;
          room = this.gamesService.roomManager.createRoom(
            dbRoom.roomCode,
            dbRoom.gameMode,
            dbRoom.title,
            questions,
            dbDuration,
            effectiveDbLang,
            isLiveRoom,
            dbRoom.allowLateJoin,
          );
        }
      }

      if (dbRoom) {
        room.quizSettings ??= storedSettings ?? { showAnswerAfterEach: dbRoom.showAnswerAfterEach };
        room.quizStartsAt ??= dbRoom.quizStartsAt?.getTime();
      }

      if (client.data.roomCode && client.data.roomCode !== code) {
        await client.leave(`game_spectators_${client.data.roomCode}`);
        await client.leave(`game_room_${client.data.roomCode}`);
        this.handleDisconnect(client);
      }
      if (client.disconnected) return { status: 'error', message: 'Phòng đã mất kết nối.' };
      if (room.isLiveMode && room.hostUserId && room.hostUserId !== userId) spectator = true;
      if (room.status === 'FINISHED' && !room.players.has(userId) && !spectator) {
        return { status: 'error', message: 'Phòng đã đóng.' };
      }
      if (!spectator && !room.players.has(userId) && room.status !== 'WAITING' && (!room.allowLateJoin || room.exam)) {
        return { status: 'error', message: 'Trận đã bắt đầu. Bạn có thể vào xem.' };
      }
      if (!spectator && dbRoom && !room.isLiveMode && !isOwner && !room.players.has(userId) &&
          Array.from(room.players.values()).filter((player) => !player.isCommenter).length >= dbRoom.maxPlayers) {
        return { status: 'error', message: 'Phòng đã đầy.' };
      }
      if (!spectator && !room.scheduled && !room.hostUserId) room.hostUserId = dbRoom?.hostUserId ?? userId;
      const player = spectator ? null : this.gamesService.roomManager.addPlayer(
        code,
        userId,
        data.displayName,
        data.avatar,
        client.id,
        room.hostUserId === userId,
      );

      client.data.userId = spectator ? undefined : userId;
      client.data.roomCode = code;
      await client.join(`game_room_${code}`);
      if (spectator) await client.join(`game_spectators_${code}`);
      else await client.leave(`game_spectators_${code}`);

      const liveStatus = this.liveIntegration.getLiveStatus(code);

      // Notify player
      client.emit('room:joined_success', {
        roomCode: code,
        title: room.title,
        gameMode: room.gameMode,
        status: room.status,
        totalRounds: room.totalRounds,
        currentRound: room.currentRound,
        languageId: room.languageId,
        isLiveMode: room.isLiveMode,
        isSpectator: spectator,
        liveStatus,
        quizStartsAt: room.quizStartsAt,
        showLeaderboard: room.quizSettings?.showLeaderboard,
        recentComments: room.recentComments,
        canEditQuiz: Boolean(dbRoom && isOwner),
        hostName: room.hostUserId ? room.players.get(room.hostUserId)?.displayName : undefined,
        questionParts: room.questions.map(({ part }, index) => ({ round: index + 1, part })),
        player: player && this.roomRoster(room).find(entry => entry.userId === player.userId),
        players: this.roomRoster(room),
        roundAnswerCount: room.roundAnswerCount,
        liveOptionVotes: room.liveOptionVotes ?? {},
        commenterRanking: this.getLiveRanking(code),
      });

      this.broadcastViewerCount(code);

      // Broadcast to all participants
      if (player) this.server.to(`game_room_${code}`).emit('room:player_joined', {
        player: this.roomRoster(room).find(entry => entry.userId === player.userId),
        totalPlayers: room.players.size,
        players: this.roomRoster(room),
      });


      if (player && !room.isLiveMode) client.emit('room:battle_history', this.getBattleHistory(room, player));
      if (room.status === 'FINISHED') client.emit('game_finished', this.getFinalResult(room));
      else if (room.exam) this.emitExamSnapshot(client, room);

      // If user rejoined an IN_ROUND game, send current question state immediately
      if ((room.status === 'IN_ROUND' || room.status === 'PAUSED') && room.currentQuestion) {
        const deadlineAt = roundDeadline(room);
        const remainingSec = Number.isFinite(deadlineAt) ? Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)) : null;
        client.emit('round_started', {
          round: room.currentRound,
          isLiveMode: room.isLiveMode,
          liveOptionVotes: room.liveOptionVotes ?? {},
          liveTop3: this.visibleLiveAwards(room),
          totalRounds: room.totalRounds,
          question: {
            id: room.currentQuestion.id,
            prompt: room.currentQuestion.prompt,
            direction: room.currentQuestion.direction,
            category: room.currentQuestion.category,
            imageUrl: room.currentQuestion.imageUrl,
            difficulty: room.currentQuestion.difficulty,
            audioUrl: room.currentQuestion.audioUrl,
            options: room.currentQuestion.options,
            languageCode: room.currentQuestion.languageCode,
            questionType: room.currentQuestion.questionType,
            phonetic: room.currentQuestion.phonetic,
            targetWord: room.currentQuestion.targetWord,
            hint: room.currentQuestion.hint,
          },
          durationSec: room.roundDurationSec,
          remainingSec,
          serverTime: Date.now(),
          deadlineAt: Number.isFinite(roundDeadline(room)) ? roundDeadline(room) : null,
          untimed: !room.isLiveMode && room.quizSettings?.roundUntimed,
          alreadyAnswered: player?.lastAnsweredRound === room.currentRound,
          roundAnswerCount: room.roundAnswerCount,
          totalParticipants: room.players.size,
        });
        if (room.status === 'PAUSED') client.emit('room:game_paused', { remainingSec: room.remainingOnPause ?? 0 });
      } else if (room.status === 'ROUND_SUMMARY' && room.currentQuestion) {
        const inAppRanking = this.getVisibleBattleRanking(room.roomCode);
        const commenterRanking = this.getLiveRanking(room.roomCode);
        client.emit('round_started', {
          round: room.currentRound,
          isLiveMode: room.isLiveMode,
          liveOptionVotes: room.liveOptionVotes ?? {},
          liveTop3: this.visibleLiveAwards(room),
          totalRounds: room.totalRounds,
          question: this.publicQuestion(room.currentQuestion),
          durationSec: room.roundDurationSec,
          remainingSec: 0,
        });
        client.emit('round_ended', {
          round: room.currentRound,
          ...this.getRoundReveal(room),
          ranking: inAppRanking,
          inAppRanking,
          commenterRanking,
          roundAnswerCount: room.roundAnswerCount,
          totalParticipants: room.players.size,
        });
        if (room.livePhase) client.emit('live_quiz_phase', { ...room.livePhase, round: room.currentRound, serverTime: Date.now() });
      }

      return { status: 'success', roomCode: code };
    } catch (err: any) {
      this.logger.error(`Error joining custom room: ${err?.message}`);
      return { status: 'error', message: 'Không thể vào phòng lúc này. Vui lòng thử lại.' };
    }
  }

  /**
   * Player toggles ready status in waiting room
   */
  @SubscribeMessage('room:toggle_ready')
  handleToggleReady(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomCode: string; userId: string; isReady: boolean },
  ) {
    const code = data.roomCode.toUpperCase();
    if (client.data.roomCode !== code || !client.data.userId) return { status: 'ignored' };
    this.server.to(`game_room_${code}`).emit('room:player_ready_changed', {
      userId: client.data.userId,
      isReady: data.isReady,
    });
    return { status: 'success' };
  }

  /**
   * Host starts game from waiting room
   */
  @SubscribeMessage('room:host_start_game')
  handleHostStartGame(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomCode: string },
  ) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    const room = this.gamesService.roomManager.getRoom(code);
    if (room?.quizStartsAt && Date.now() < room.quizStartsAt) {
      return { status: 'error', message: 'Chưa đến giờ bắt đầu theo lịch.' };
    }
    if (room?.isLiveMode && !this.tiktokReady(code)) {
      return { status: 'error', message: 'Kết nối TikTok Live trước khi bắt đầu trận.' };
    }
    if (!this.scheduleGameStart(code, 5)) return { status: 'error', message: 'Phòng đang chạy hoặc chưa có câu hỏi.' };
    this.server.to(`game_room_${code}`).emit('room:starting_countdown', { countdownSec: 5 });
    return { status: 'starting' };
  }

  /**
   * Host pauses current round
   */
  @SubscribeMessage('room:host_pause_game')
  handleHostPauseGame(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    const room = this.gamesService.roomManager.getRoom(code);
    if (room?.exam && room.status === 'IN_ROUND') {
      room.status = 'PAUSED';
      room.exam.pausedAt = Date.now();
      this.clearTimer(`round_${code}`);
      this.broadcastExam(room);
      return { status: 'paused' };
    }
    const paused = this.gamesService.roomManager.pauseRound(code);
    if (paused) {
      const roundTimerKey = `round_${code}`;
      if (this.roomTimers.has(roundTimerKey)) {
        clearTimeout(this.roomTimers.get(roundTimerKey)!);
        this.roomTimers.delete(roundTimerKey);
      }
      this.server.to(`game_room_${code}`).emit('room:game_paused', {
        remainingSec: paused.remainingSec,
      });
    }
    return { status: 'paused' };
  }

  /**
   * Host resumes current round
   */
  @SubscribeMessage('room:host_resume_game')
  handleHostResumeGame(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    const room = this.gamesService.roomManager.getRoom(code);
    if (room?.exam?.pausedAt && room.status === 'PAUSED') {
      const pausedMs = Date.now() - room.exam.pausedAt;
      room.exam.pausedMs += pausedMs;
      room.exam.deadlineAt = Math.min(room.exam.deadlineAt + pausedMs, room.quizSettings?.endsAt ?? Infinity);
      room.exam.pausedAt = undefined;
      room.status = 'IN_ROUND';
      this.startExamTimer(room);
      this.broadcastExam(room);
      return { status: 'resumed' };
    }
    const resumed = this.gamesService.roomManager.resumeRound(code);
    if (resumed && room) {
      this.armRoundTimer(room);
      const deadlineAt = roundDeadline(room);
      this.server.to(`game_room_${code}`).emit('room:game_resumed', {
        remainingSec: Number.isFinite(deadlineAt) ? Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)) : null,
        deadlineAt: Number.isFinite(deadlineAt) ? deadlineAt : null,
        serverTime: Date.now(),
      });
    }
    return { status: 'resumed' };
  }

  /**
   * Host extends thinking time dynamically (+5s or specified extraSec)
   */
  @SubscribeMessage('room:host_extend_time')
  handleHostExtendTime(
    @ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string; extraSec?: number },
  ) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    if (this.gamesService.roomManager.getRoom(code)?.isLiveMode) return { status: 'ignored' };
    const extra = Number.isFinite(data.extraSec) ? Math.max(1, Math.min(15, Math.trunc(data.extraSec!))) : 5;
    const res = this.gamesService.roomManager.extendRoundTime(code, extra);
    if (res) {
      const room = this.gamesService.roomManager.getRoom(code);
      if (room?.status === 'IN_ROUND') {
        const key = `round_${code}`;
        this.clearTimer(key);
        this.armRoundTimer(room);
      }

      this.server.to(`game_room_${code}`).emit('room:time_extended', {
        extraSec: extra,
        newRemainingSec: res.newRemainingSec,
      });
    }
    return { status: 'extended' };
  }

  /**
   * Host advances immediately to next round
   */
  @SubscribeMessage('room:host_next_round')
  handleHostNextRound(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    if (this.gamesService.roomManager.getRoom(code)?.isLiveMode) return { status: 'ignored' };
    const roundTimerKey = `round_${code}`;
    if (this.roomTimers.has(roundTimerKey)) {
      clearTimeout(this.roomTimers.get(roundTimerKey)!);
      this.roomTimers.delete(roundTimerKey);
    }
    this.endRound(code);
    return { status: 'advanced' };
  }

  /**
   * Host ends game immediately
   */
  @SubscribeMessage('room:host_end_game')
  handleHostEndGame(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    const roundTimerKey = `round_${code}`;
    if (this.roomTimers.has(roundTimerKey)) {
      clearTimeout(this.roomTimers.get(roundTimerKey)!);
      this.roomTimers.delete(roundTimerKey);
    }
    const room = this.gamesService.roomManager.getRoom(code);
    if (room) room.liveAutoContinueAt = undefined;
    this.clearTimer(`continue_${code}`);
    if (room?.status === 'FINISHED' && room.isLiveMode) {
      this.finalResults.delete(room);
      this.server.to(`game_room_${code}`).emit('live_match_auto_stopped');
      void this.liveIntegration.disconnectRoomLive(code);
    }
    this.finishGame(code);
    return { status: 'finished' };
  }

  @SubscribeMessage('room:host_next_live_match')
  async handleNextLiveMatch(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    const room = this.gamesService.roomManager.getRoom(code);
    if (!room?.isLiveMode || room.status !== 'FINISHED' || !room.liveAutoContinueAt) return { status: 'ignored' };
    this.clearTimer(`continue_${code}`);
    await this.continueLiveMatch(room);
    return { status: 'continued' };
  }

  /**
   * Connect TikTok Live or Mock Provider
   */
  @SubscribeMessage('room:connect_live')
  async handleConnectLive(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      roomCode: string;
      provider?: LiveProviderType;
      channelName: string;
      roomId?: string;
      sessionToken?: string;
    },
  ) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    if (!this.gamesService.roomManager.getRoom(code)?.isLiveMode) return { status: 'error', message: 'Phòng Battle không có kết nối TikTok.' };
    const res = await this.liveIntegration.connectRoomLive(
      code,
      data.provider || 'TIKTOK_LIVE',
      data.channelName,
      { roomId: data.roomId, sessionToken: data.sessionToken },
    );

    const room = this.gamesService.roomManager.getRoom(code);
    if (room && res.success && this.liveIntegration.getLiveStatus(code).provider === res.provider) {
      room.liveProvider = res.provider;
    }

    if (res.provider === 'MOCK' || res.status === 'ERROR') this.server.to(`game_room_${code}`).emit('live_status_changed', res);
    return res;
  }

  /**
   * Disconnect Live Integration
   */
  @SubscribeMessage('room:disconnect_live')
  async handleDisconnectLive(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    await this.liveIntegration.disconnectRoomLive(code);
    const latest = this.liveIntegration.getLiveStatus(code);
    if (latest.status !== 'DISCONNECTED') return latest;
    const room = this.gamesService.roomManager.getRoom(code);
    if (room) {
      room.liveProvider = undefined;
    }
    const res = {
      success: true,
      status: 'DISCONNECTED',
      message: 'Đã ngắt kết nối Live Integration.',
      provider: 'MOCK' as LiveProviderType,
    };
    this.server.to(`game_room_${code}`).emit('live_status_changed', res);
    return res;
  }

  @SubscribeMessage('room:ingest_live_comment')
  handleIngestLiveComment(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      roomCode: string;
      uniqueId: string;
      nickname?: string;
      comment: string;
      profilePictureUrl?: string;
      timestamp?: number;
      eventId?: string;
    },
  ) {
    const code = typeof data?.roomCode === 'string' ? data.roomCode.toUpperCase() : '';
    if (!code || !this.isHost(client, code)) return this.hostDenied();
    if (!data?.comment) return { status: 'error', message: 'Missing comment' };
    this.tiktokAdapter.ingestExternalComment(data.roomCode, {
      uniqueId: data.uniqueId || 'viewer',
      nickname: data.nickname || data.uniqueId || 'Khán giả',
      comment: data.comment,
      profilePictureUrl: data.profilePictureUrl,
      timestamp: data.timestamp,
      eventId: data.eventId,
    });
    return { status: 'ok' };
  }

  /**
   * Host triggers a simulated test comment
   */
  @SubscribeMessage('room:send_mock_comment')
  handleSendMockComment(
    @ConnectedSocket() client: Socket, @MessageBody()
    data: {
      roomCode: string;
      username?: string;
      displayName?: string;
      commentText: string;
    },
  ) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    if (this.gamesService.roomManager.getRoom(code)?.liveProvider !== 'MOCK') return { status: 'ignored' };
    const event = this.liveIntegration.sendMockComment(data.roomCode, data);
    return { status: 'sent', event };
  }

  /**
   * Host triggers a burst of mock audience comments
   */
  @SubscribeMessage('room:simulate_batch_comments')
  handleSimulateBatchComments(@ConnectedSocket() client: Socket, @MessageBody() data: { roomCode: string; count?: number }) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code)) return this.hostDenied();
    if (this.gamesService.roomManager.getRoom(code)?.liveProvider !== 'MOCK') return { status: 'ignored' };
    const events = this.liveIntegration.simulateAudienceBatch(data.roomCode, data.count || 8);
    return { status: 'simulating', count: events.length };
  }

  /**
   * Host kicks a player from waiting room
   */
  @SubscribeMessage('room:kick_user')
  handleKickUser(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { roomCode: string; targetUserId: string },
  ) {
    const code = data.roomCode.toUpperCase();
    if (!this.isHost(client, code) || data.targetUserId === client.data.userId) return this.hostDenied();
    this.gamesService.roomManager.removePlayer(code, data.targetUserId);
    this.server.to(`game_room_${code}`).emit('room:player_kicked', {
      targetUserId: data.targetUserId,
    });
    this.broadcastRanking(code);
    return { status: 'success' };
  }

  /**
   * Chat message inside waiting room or battle room
   */
  @SubscribeMessage('room:send_chat')
  handleRoomChat(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      roomCode: string;
      userId: string;
      displayName: string;
      message: string;
      avatar?: string;
    },
  ) {
    if (!data.message || !data.message.trim()) return;
    const code = data.roomCode.toUpperCase();
    const player = this.gamesService.roomManager.getRoom(code)?.players.get(client.data.userId);
    if (client.data.roomCode !== code || player?.socketId !== client.id || !player.isConnected) return;
    this.server.to(`game_room_${code}`).emit('room:chat_message', {
      id: Date.now().toString(),
      userId: player.userId,
      displayName: player.displayName,
      avatar: player.avatar,
      message: data.message.trim().slice(0, 500),
      timestamp: Date.now(),
    });
  }

  /**
   * Enter RabbitMQ Matchmaking Queue for balanced Arena battles
   */
  @SubscribeMessage('queue_matchmaking')
  async handleQueueMatchmaking(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      gameMode: GameModeType;
      userId: string;
      displayName: string;
      avatar: string;
    },
  ) {
    const userId = await this.authenticate(client);
    if (!userId) return { status: 'error', message: 'Vui lòng đăng nhập lại để tham gia.' };
    try {
      const mode = data.gameMode || GameModeType.TRANSLATION_RUSH;
      const enqueued = await this.gamesService.enqueueMatchmaking(mode, {
        userId,
        displayName: data.displayName,
        avatar: data.avatar,
        socketId: client.id,
      });

      if (!enqueued) {
        client.emit('matchmaking_status', {
          status: 'ALREADY_QUEUED',
          gameMode: mode,
          message: 'Bạn đang có yêu cầu ghép trận đang chờ xử lý. Vui lòng đợi trong giây lát!',
        });
        return { status: 'already_queued', gameMode: mode };
      }

      client.emit('matchmaking_status', {
        status: 'QUEUED',
        gameMode: mode,
        message: 'Đã vào hàng đợi tìm đối thủ đấu trường...',
        queuedAt: Date.now(),
      });
      return { status: 'queued', gameMode: mode };
    } catch (err: any) {
      this.logger.error(`Failed to queue player for matchmaking: ${err?.message}`);
      return { status: 'error', message: 'Không thể xếp vào hàng đợi thi đấu.' };
    }
  }

  /**
   * Start game countdown immediately
   */
  private emitExamSnapshot(client: Socket, room: GameRoom) {
    const exam = room.exam;
    if (!exam) return;
    const player = room.players.get(client.data.userId);
    const attempt = player ? exam.attempts.get(player.userId) : undefined;
    client.emit('room:exam_snapshot', {
      deadlineAt: Number.isFinite(exam.deadlineAt) ? exam.deadlineAt : null,
      serverTime: exam.pausedAt ?? Date.now(),
      paused: Boolean(exam.pausedAt),
      questions: player ? room.questions.map(question => this.publicQuestion(question)) : [],
      answers: attempt?.answers ?? {},
      submitted: Boolean(attempt?.submittedAt),
    });
  }

  private startExamTimer(room: GameRoom) {
    this.clearTimer(`round_${room.roomCode}`);
    if (room.exam && Number.isFinite(room.exam.deadlineAt)) {
      this.roomTimers.set(`round_${room.roomCode}`, setTimeout(
        () => void this.finishGame(room.roomCode), Math.max(0, room.exam.deadlineAt - Date.now()),
      ));
    }
  }

  private broadcastExam(room: GameRoom) {
    for (const id of this.server.sockets.adapter.rooms.get(`game_room_${room.roomCode}`) ?? []) {
      const client = this.server.sockets.sockets.get(id);
      if (client) this.emitExamSnapshot(client, room);
    }
  }

  private examSession(client: Socket) {
    const room = this.gamesService.roomManager.getRoom(client.data.roomCode ?? '');
    const exam = room?.exam;
    const player = room?.players.get(client.data.userId);
    if (!room || !exam || !player || player.socketId !== client.id || room.status !== 'IN_ROUND'
      || Date.now() >= exam.deadlineAt) return null;
    let attempt = exam.attempts.get(player.userId);
    if (!attempt) {
      attempt = { answers: {} };
      exam.attempts.set(player.userId, attempt);
    }
    return { room, exam, attempt };
  }

  @SubscribeMessage('room:exam_answer')
  handleExamAnswer(@ConnectedSocket() client: Socket, @MessageBody() data: { index?: number; answer?: string }) {
    const session = this.examSession(client);
    if (!session || session.attempt.submittedAt || !Number.isInteger(data?.index)
      || typeof data?.answer !== 'string' || data.answer.length > 256) return { status: 'ignored' };
    const index = data.index!;
    const question = session.room.questions[index];
    const answer = data.answer.trim();
    if (!question || (question.options?.length && answer && !'ABCD'.slice(0, question.options.length).split('').includes(answer))) {
      return { status: 'ignored' };
    }
    if (answer) session.attempt.answers[index] = answer;
    else delete session.attempt.answers[index];
    return { status: 'saved' };
  }

  @SubscribeMessage('room:exam_submit')
  handleExamSubmit(@ConnectedSocket() client: Socket) {
    const session = this.examSession(client);
    if (!session) return { status: 'ignored' };
    const { room, exam, attempt } = session;
    if (!attempt.submittedAt) {
      attempt.submittedAt = Date.now();
      attempt.durationMs = attempt.submittedAt - exam.startsAt - exam.pausedMs;
    }
    if (Array.from(room.players.keys()).every(id => exam.attempts.get(id)?.submittedAt)) {
      void this.finishGame(room.roomCode);
    }
    return { status: 'submitted' };
  }

  private tiktokReady(roomCode: string): boolean {
    const live = this.liveIntegration.getLiveStatus(roomCode);
    return live.provider === 'TIKTOK_LIVE' && live.status === 'CONNECTED';
  }

  private scheduleGameStart(roomCode: string, countdownSec: number) {
    let remaining = countdownSec;
    const room = this.gamesService.roomManager.getRoom(roomCode);
    if (!room || room.status !== 'WAITING' || room.editingQuiz || !room.totalRounds || (room.isLiveMode && !this.tiktokReady(roomCode))) return false;

    room.status = 'STARTING';
    const timerKey = `start_${roomCode}`;

    if (this.roomTimers.has(timerKey)) {
      clearInterval(this.roomTimers.get(timerKey)!);
    }

    // Emit initial countdown immediately at t = 0 so players don't wait 1s before seeing countdown
    this.server.to(`game_room_${roomCode}`).emit('game_starting_countdown', {
      secondsRemaining: remaining,
    });
    remaining -= 1;

    const interval = setInterval(() => {
      if (remaining < 0) {
        clearInterval(interval);
        this.roomTimers.delete(timerKey);
        if (room.isLiveMode && !this.tiktokReady(roomCode)) {
          room.status = 'WAITING';
          this.server.to(`game_room_${roomCode}`).emit('room:starting_cancelled');
          return;
        }
        room.matchStartedAt ??= Date.now();
        void this.gamesService.prisma.customGameRoom.updateMany({
          where: { roomCode, status: { in: ['WAITING', 'STARTING'] } },
          data: { status: 'IN_PROGRESS', startedAt: new Date(room.matchStartedAt) },
        }).catch((error) => this.logger.error(`Could not persist start time for room ${roomCode}`, error));
        const format = room.quizSettings?.gameplayFormat;
        if (format === 'EXAM' || format === 'TIMED_RUN') {
          this.gamesService.roomManager.startExam(room);
          this.startExamTimer(room);
          this.broadcastExam(room);
        } else this.startNextRound(roomCode);
        return;
      }

      this.server.to(`game_room_${roomCode}`).emit('game_starting_countdown', {
        secondsRemaining: remaining,
      });

      remaining -= 1;
    }, 1000);

    this.roomTimers.set(timerKey, interval);
    return true;
  }

  private startNextRound(roomCode: string) {
    const roundData = this.gamesService.roomManager.startRound(roomCode);
    if (!roundData) {
      this.finishGame(roomCode);
      return;
    }

    const room = this.gamesService.roomManager.getRoom(roomCode);
    if (!room) return;

    this.server.to(`game_room_${roomCode}`).emit('round_started', {
      round: roundData.round,
      isLiveMode: room.isLiveMode,
      totalRounds: room.totalRounds,
      question: this.publicQuestion(roundData.question),
      durationSec: room.roundDurationSec,
      serverTime: Date.now(),
      deadlineAt: Number.isFinite(roundDeadline(room)) ? roundDeadline(room) : null,
      untimed: !room.isLiveMode && room.quizSettings?.roundUntimed,
      roundAnswerCount: 0,
      totalParticipants: room.players.size,
    });

    this.armRoundTimer(room);
  }

  private armRoundTimer(room: GameRoom) {
    const deadlineAt = roundDeadline(room);
    if (Number.isFinite(deadlineAt)) {
      this.roomTimers.set(`round_${room.roomCode}`, setTimeout(
        () => this.endRound(room.roomCode), Math.max(0, deadlineAt - Date.now()),
      ));
    }
  }

  private publicQuestion(question: NonNullable<GameRoom['currentQuestion']>) {
    const { correctAnswer, correctOptionIndex, acceptedAnswers, explanation, ...visible } = question;
    return visible;
  }

  private getBattleHistory(room: GameRoom, player: RoomPlayer) {
    if (room.isLiveMode || (room.status !== 'FINISHED' && room.quizSettings?.showAnswerAfterEach === false)) return [];
    const answers = this.gamesService.roomManager.getBattleAnswers(player);
    const revealed = room.status === 'ROUND_SUMMARY' || room.status === 'FINISHED'
      ? room.currentRound : Math.max(0, room.currentRound - 1);
    return room.questions.slice(0, room.status === 'FINISHED' ? room.totalRounds : revealed).map((question, index) => {
      const round = index + 1;
      const answer = answers?.get(round);
      const optionIndex = question.options?.length && answer
        ? ['A', 'B', 'C', 'D'].indexOf(answer.selectedText.toUpperCase()) : -1;
      const selectedOptionIndex = optionIndex >= 0 && optionIndex < (question.options?.length ?? 0) ? optionIndex : undefined;
      return {
        round,
        part: question.part,
        prompt: question.prompt,
        options: question.options,
        imageUrl: question.imageUrl,
        ...(room.exam && index === 0 ? { examDurationMs: player.lastResponseTimeMs } : {}),
        correctOptionIndex: question.correctOptionIndex,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        selectedOptionIndex,
        skipped: !answer || answer.skipped,
        ...answer,
      };
    });
  }

  private broadcastBattleHistory(room: GameRoom) {
    if (room.isLiveMode) return;
    for (const player of room.players.values()) {
      if (player.isConnected && !player.isCommenter) {
        this.server.to(player.socketId).emit('room:battle_history', this.getBattleHistory(room, player));
      }
    }
  }

  private roomRoster(room: GameRoom) {
    return Array.from(room.players.values()).filter(player => !player.isCommenter).map(
      ({ userId, displayName, avatar, isHost, isConnected, score, rank, streak, correctCount }) => ({
        userId, displayName, avatar, isHost, isConnected,
        ...(!room.exam && room.quizSettings?.showLeaderboard !== false ? { score, rank, streak, correctCount } : {}),
      }),
    );
  }

  private getVisibleBattleRanking(code: string) {
    const room = this.gamesService.roomManager.getRoom(code);
    if (!room || room.isLiveMode) return [];
    if (room.exam || room.quizSettings?.showLeaderboard === false) return this.roomRoster(room);
    return this.gamesService.roomManager.getInAppLeaderboard(code).map(player => this.publicStanding(player));
  }

  private publicStanding(player: RoomPlayer) {
    const { userId, displayName, avatar, rank, score, correctCount, answeredCount, totalResponseTimeMs,
      streak, username, speedPlacements, isHost, isConnected, isEliminated, lives, team } = player;
    return { userId, displayName, avatar, rank, score, correctCount, answeredCount, totalResponseTimeMs,
      streak, username, speedPlacements, isHost, isConnected, isEliminated, lives, team };
  }

  private getLiveRanking(code: string) {
    return this.gamesService.roomManager.getCommenterLeaderboard(code).map(player => this.publicStanding(player));
  }

  private visibleLiveAwards(room: GameRoom) {
    return room.status === 'IN_ROUND' || room.status === 'PAUSED'
      ? [] : room.questionCommentAwards?.get(room.currentRound) ?? [];
  }

  private getRoundReveal(room: GameRoom) {
    const question = room.currentQuestion;
    const correctOptionIndex = question?.correctOptionIndex;
    const correctAnswer = (correctOptionIndex !== undefined ? question?.options?.[correctOptionIndex] : undefined)
      ?? question?.correctAnswer ?? '';
    const acceptedAnswers = room.isLiveMode && !question?.options?.length
      ? [correctAnswer, ...(question?.acceptedAnswers ?? [])].filter(Boolean).map(normalizeLiveAnswer)
      : undefined;
    const showAnswer = room.isLiveMode || room.quizSettings?.showAnswerAfterEach !== false;
    return {
      correctAnswer: showAnswer ? correctAnswer : undefined,
      correctOptionIndex: showAnswer ? correctOptionIndex : undefined,
      acceptedAnswers,
      explanation: showAnswer && room.quizSettings?.showExplanation !== false ? question?.explanation ?? '' : undefined,
      serverTime: Date.now(),
      summaryEndsAt: room.summaryEndsAt,
      liveOptionVotes: room.liveOptionVotes ?? {},
      liveTop3: this.visibleLiveAwards(room),
    };
  }

  private endRound(roomCode: string) {
    const room = this.gamesService.roomManager.getRoom(roomCode);
    if (!room || room.exam || (room.status !== 'IN_ROUND' && room.status !== 'PAUSED')) return;
    this.clearTimer(`round_${roomCode}`);

    room.status = 'ROUND_SUMMARY';
    this.gamesService.roomManager.settleLiveRound(room);
    const liveTimings: [LiveQuizPhase, number][] = [
      ['reveal', 5],
      ['ranking', room.quizSettings?.rankingSec ?? 5],
    ];
    const summaryDurationMs = room.isLiveMode
      ? liveTimings.reduce((total, [, seconds]) => total + seconds * 1000, 0)
      : room.quizSettings?.showAnswerAfterEach === false ? 2000 : 7000;
    room.summaryEndsAt = Date.now() + summaryDurationMs;
    this.broadcastBattleHistory(room);
    const inAppRanking = this.getVisibleBattleRanking(roomCode);
    const commenterRanking = this.getLiveRanking(roomCode);

    const reveal = this.getRoundReveal(room);
    this.server.to(`game_room_${roomCode}`).emit('round_ended', {
      round: room.currentRound,
      ...reveal,
      ranking: inAppRanking,
      inAppRanking,
      commenterRanking,
      top3InApp: inAppRanking.slice(0, 3),
      top3Commenters: commenterRanking.slice(0, 3),
      roundAnswerCount: room.roundAnswerCount,
      correctCommentersCount: room.correctCommentersCount || 0,
      totalParticipants: room.players.size,
      summary: {
        round: room.currentRound,
        correctAnswer: reveal.correctAnswer,
        correctOptionIndex: reveal.correctOptionIndex,
        explanation: reveal.explanation,
      },
    });

    const summaryKey = `summary_${roomCode}`;
    const next = () => {
      this.roomTimers.delete(summaryKey);
      if (room.status !== 'ROUND_SUMMARY') return;
      if (room.currentRound >= room.totalRounds) void this.finishGame(roomCode, true);
      else this.startNextRound(roomCode);
    };
    if (!room.isLiveMode) {
      this.roomTimers.set(summaryKey, setTimeout(next, summaryDurationMs));
      return;
    }
    const advancePhase = (index: number) => {
      if (room.status !== 'ROUND_SUMMARY') return;
      const timing = liveTimings[index];
      if (!timing) {
        next();
        return;
      }
      const [phase, durationSec] = timing;
      const serverTime = Date.now();
      room.livePhase = { phase, endsAt: serverTime + durationSec * 1000, durationSec };
      this.server.to(`game_room_${roomCode}`).emit('live_quiz_phase', {
        ...room.livePhase, round: room.currentRound, serverTime,
      });
      this.roomTimers.set(summaryKey, setTimeout(() => advancePhase(index + 1), durationSec * 1000));
    };
    advancePhase(0);
  }

  @SubscribeMessage('submit_answer')
  async handleSubmitAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    data: {
      roomCode: string;
      userId: string;
      answer: string;
      round: number;
      skip?: boolean;
    },
  ) {
    const code = data.roomCode.toUpperCase();
    const playerInRoom = this.gamesService.roomManager.getRoom(code)?.players.get(client.data.userId);
    if (client.data.roomCode !== code || playerInRoom?.socketId !== client.id || !playerInRoom.isConnected || !Number.isInteger(data.round) ||
        (data.skip !== true && (typeof data.answer !== 'string' || !data.answer.trim() || data.answer.length > 256))) {
      return { status: 'ignored' };
    }
    const result = await this.gamesService.roomManager.submitAnswer(
      code,
      client.data.userId,
      data.answer,
      data.round,
      data.skip === true,
    );

    if (!result) {
      return { status: 'ignored' };
    }

    const { evaluation, player } = result;

    client.emit('answer_result', {
      round: data.round,
      skipped: data.skip === true,
      evaluation: this.gamesService.roomManager.getRoom(code)?.quizSettings?.showAnswerAfterEach !== false
        ? { ...evaluation, matchedAnswer: undefined, feedbackText: evaluation.isCorrect ? 'Chính xác' : 'Đã ghi nhận' } : undefined,
      currentScore: player.score,
      currentStreak: player.streak,
      rank: player.rank,
    });

    const room = this.gamesService.roomManager.getRoom(code);
    const inAppRanking = this.getVisibleBattleRanking(code);
    const commenterRanking = this.getLiveRanking(code);

    this.server.to(`game_room_${code}`).emit('live_ranking_update', {
      ranking: inAppRanking,
      inAppRanking,
      commenterRanking,
      top3InApp: inAppRanking.slice(0, 3),
      top3Commenters: commenterRanking.slice(0, 3),
      roundAnswerCount: room?.roundAnswerCount || 0,
      totalParticipants: room?.players.size || 0,
      lastAnsweredBy: room?.quizSettings?.showLeaderboard === false ? undefined : {
        displayName: player.displayName,
        scoreAdded: evaluation.score,
        isCorrect: evaluation.isCorrect,
        streak: player.streak,
      },
    });

    if (room && room.status === 'IN_ROUND' && !room.isLiveMode) {
      const allAnswered = Array.from(room.players.values()).filter((p) => !p.isCommenter && p.isConnected && !p.isEliminated).every(
        (p) => p.lastAnsweredRound === room.currentRound && Boolean(p.lastAnswerEvaluation),
      );
      if (allAnswered) {
        const roundTimerKey = `round_${code}`;
        if (this.roomTimers.has(roundTimerKey)) {
          clearTimeout(this.roomTimers.get(roundTimerKey)!);
          this.roomTimers.delete(roundTimerKey);
        }
        this.endRound(code);
      }
    }

    return { status: 'submitted' };
  }

  private async finishGame(roomCode: string, continueLive = false) {
    const code = roomCode.toUpperCase();
    const room = this.gamesService.roomManager.getRoom(code);
    if (!room || room.status === 'FINISHED') return;

    this.gamesService.roomManager.settleLiveRound(room);
    if (room.exam) this.gamesService.roomManager.gradeExam(room);
    room.status = 'FINISHED';
    room.finishedAt = Date.now();
    room.liveAutoContinueAt = continueLive && room.isLiveMode && (!room.quizSettings?.endsAt || room.quizSettings.endsAt > Date.now())
      ? room.finishedAt + 10000 : undefined;
    this.clearTimer(`start_${code}`);
    this.clearTimer(`round_${code}`);
    this.clearTimer(`summary_${code}`);
    this.broadcastBattleHistory(room);
    const final = this.getFinalResult(room);
    const reviews = room.isLiveMode ? undefined : Object.fromEntries(
      Array.from(room.players.values(), player => [player.userId, this.getBattleHistory(room, player)]),
    );
    this.server.to(`game_room_${code}`).emit('game_finished', final);
    const settlement = Promise.allSettled([
      this.gamesService.prisma.customGameRoom.updateMany({
        where: { roomCode: code, hostUserId: room.hostUserId ?? '' },
        data: {
          status: 'COMPLETED', finishedAt: new Date(room.finishedAt),
          startedAt: room.matchStartedAt ? new Date(room.matchStartedAt) : undefined,
          quizResult: room.hadUnverifiedLiveAnswers ? undefined : JSON.parse(JSON.stringify({ final, reviews })),
        },
      }),
      this.gamesService.persistGameResults(code),
      ...(room.isLiveMode && !room.liveAutoContinueAt ? [this.liveIntegration.disconnectRoomLive(code)] : []),
    ]);
    this.liveSettlements.set(room, settlement);
    const writes = await settlement;
    this.liveSettlements.delete(room);
    for (const write of writes) {
      if (write.status === 'rejected') this.logger.error(`Could not persist result for room ${code}`, write.reason);
    }
    if (room.liveAutoContinueAt) {
      this.roomTimers.set(`continue_${code}`, setTimeout(() => {
        this.roomTimers.delete(`continue_${code}`);
        void this.continueLiveMatch(room).catch(error => this.logger.error(`Could not continue Live room ${code}`, error));
      }, Math.max(0, (room.liveAutoContinueAt ?? Date.now()) - Date.now())));
    }
  }

  private async continueLiveMatch(room: GameRoom) {
    if (this.liveSettlements.has(room)) await this.liveSettlements.get(room);
    if (!room.liveAutoContinueAt || this.gamesService.roomManager.getRoom(room.roomCode) !== room || room.status !== 'FINISHED'
      || (room.quizSettings?.endsAt && room.quizSettings.endsAt <= Date.now())) return;
    const used = room.usedLiveQuestionIds ??= new Set<string>();
    room.questions.forEach(question => used.add(question.id));
    const count = room.totalRounds;
    // Rotate within the configured language and mode, drawing from the full preset bank.
    const candidates = await this.questionProvider.getQuestionsForRoom('SYSTEM_PRESET', undefined,
      Math.max(100, count * 3), room.gameMode, room.languageId);
    let fresh = candidates.filter(question => !used.has(question.id));
    if (fresh.length < count) {
      const previous = new Set(room.questions.map(question => question.id));
      used.clear();
      fresh = candidates.filter(question => !previous.has(question.id));
    }
    if (!fresh.length) {
      this.server.to(`game_room_${room.roomCode}`).emit('match_waiting_for_public_game', {
        message: 'Chưa có bộ câu hỏi mới. Chủ phòng có thể bắt đầu lại sau.',
      });
      return;
    }
    if (!room.liveAutoContinueAt || this.gamesService.roomManager.getRoom(room.roomCode) !== room || room.status !== 'FINISHED'
      || (room.quizSettings?.endsAt && room.quizSettings.endsAt <= Date.now())) return;
    room.liveMatchBaseline = new Map(Array.from(room.players.values(), player => [player.userId, {
      score: player.score, correctCount: player.correctCount, speedPlacements: player.speedPlacements ?? 0,
    }]));
    room.questions = fresh.slice(0, count);
    room.totalRounds = room.questions.length;
    room.currentRound = 0;
    room.currentQuestion = undefined;
    room.finishedAt = undefined;
    room.matchStartedAt = undefined;
    room.settledLiveRound = undefined;
    room.questionCommentAwards = new Map();
    room.pendingLiveScores = new Map();
    room.liveAcceptedEvents = new Set();
    room.recentComments = [];
    room.livePhase = undefined;
    room.summaryEndsAt = undefined;
    for (const player of room.players.values()) {
      player.lastAnsweredRound = -1;
      player.roundScore = 0;
      player.answeredCount = 0;
      player.lastAnswerEvaluation = undefined;
    }
    this.finalResults.delete(room);
    room.liveAutoContinueAt = undefined;
    room.status = 'STARTING';
    void this.gamesService.prisma.customGameRoom.updateMany({
      where: { roomCode: room.roomCode, hostUserId: room.hostUserId ?? '' },
      data: { status: 'IN_PROGRESS', currentRound: 0, startedAt: new Date(), finishedAt: null },
    }).catch(error => this.logger.error(`Could not persist next Live match for ${room.roomCode}`, error));
    this.server.to(`game_room_${room.roomCode}`).emit('live_match_restarted', {
      roomCode: room.roomCode, totalRounds: room.totalRounds, commenterRanking: this.getLiveRanking(room.roomCode),
    });
    this.startNextRound(room.roomCode);
  }

  private getFinalResult(room: GameRoom) {
    const existing = this.finalResults.get(room);
    if (existing) return existing;
    const result = this.buildFinalResult(room);
    this.finalResults.set(room, result);
    return result;
  }

  private buildFinalResult(room: GameRoom) {
    const code = room.roomCode;
    const inAppRanking = room.isLiveMode || (room.exam && room.quizSettings?.showFinalLeaderboard === false)
      ? [] : this.gamesService.roomManager.getInAppLeaderboard(code).map(player => this.publicStanding(player));
    const commenterRanking = this.getLiveRanking(code);
    const completedCount = room.exam
      ? Array.from(room.exam.attempts.values()).filter(attempt => attempt.submittedAt !== undefined).length
      : (room.isLiveMode ? commenterRanking : inAppRanking)
        .filter(player => Number(player.answeredCount ?? 0) >= room.currentRound).length;

    return {
      roomCode: code,
      gameMode: room.gameMode,
      languageId: room.languageId,
      totalRounds: room.totalRounds,
      playedRounds: room.currentRound,
      finishedAt: room.finishedAt,
      questionReview: room.isLiveMode ? room.questions.slice(0, room.currentRound).map((question, index) => ({
        round: index + 1,
        part: question.part,
        prompt: question.prompt,
        options: question.options,
        imageUrl: question.imageUrl,
        correctOptionIndex: question.correctOptionIndex,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
      })) : undefined,
      durationMs: room.matchStartedAt !== undefined && room.finishedAt !== undefined
        ? room.finishedAt - room.matchStartedAt : undefined,
      totalParticipants: room.isLiveMode ? commenterRanking.length : room.players.size,
      completedCount,
      totalValidComments: room.isLiveMode
        ? this.gamesService.roomManager.getCommenterLeaderboard(code).reduce((count, player) => count + (player.answeredCount ?? 0), 0)
        : undefined,
      ranking: inAppRanking,
      inAppRanking,
      commenterRanking,
      top3InApp: {
        first: inAppRanking[0] || null,
        second: inAppRanking[1] || null,
        third: inAppRanking[2] || null,
      },
      top3Commenters: {
        first: commenterRanking[0] || null,
        second: commenterRanking[1] || null,
        third: commenterRanking[2] || null,
      },
      top3: {
        first: inAppRanking[0] || null,
        second: inAppRanking[1] || null,
        third: inAppRanking[2] || null,
      },
      celebrationDurationSec: room.scheduled ? 20 : 0,
      autoNextMatchAt: room.liveAutoContinueAt,
    };

  }


  private broadcastRanking(roomCode: string) {
    const code = roomCode.toUpperCase();
    const room = this.gamesService.roomManager.getRoom(code);
    const inAppRanking = this.getVisibleBattleRanking(code);
    const commenterRanking = this.getLiveRanking(code);

    this.server.to(`game_room_${code}`).emit('live_ranking_update', {
      ranking: inAppRanking,
      inAppRanking,
      commenterRanking,
      top3InApp: inAppRanking.slice(0, 3),
      top3Commenters: commenterRanking.slice(0, 3),
      roundAnswerCount: room?.roundAnswerCount || 0,
      totalParticipants: room?.players.size || 0,
    });
  }
}
