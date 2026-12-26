import type { GameQuestionPayload } from './game-mode.interface';
import type { QuizRoomSettings } from './game-room.manager';
import { Injectable, Logger, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { QuestionProviderService } from './question-provider.service';
import { GamesService } from './games.service';
import { CreateCustomRoomDto, UpdateCustomRoomDto, UpdateQuizRoomDto } from './dto/custom-room.dto';
import { Prisma, CustomRoomStatus, RoomVisibility, GameModeType, QuestionSourceType } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { LiveIntegrationService } from './live-integration/live-integration.service';
import { LiveProviderType } from './live-integration/live-adapter.interface';

export function getSystemPresetRooms(languageId: string = 'en') {
  const lang = (languageId || 'en').toLowerCase().trim();

  const langMetadata: Record<string, { flag: string; name: string; focus: string; coach: string }> = {
    zh: { flag: '🇨🇳', name: 'Tiếng Trung HSK', focus: 'Hán Tự & Pinyin', coach: 'HSK Master Coach' },
    ja: { flag: '🇯🇵', name: 'Tiếng Nhật JLPT', focus: 'Kanji & Hiragana', coach: 'JLPT Sensei Coach' },
    ko: { flag: '🇰🇷', name: 'Tiếng Hàn TOPIK', focus: 'Hangul & Giao tiếp Seoul', coach: 'Seoul Vocab Coach' },
    en: { flag: '🇬🇧', name: 'Tiếng Anh TOEIC', focus: 'TOEIC 750+ & Oxford Core', coach: 'VocabFlow AI Coach' },
    de: { flag: '🇩🇪', name: 'Tiếng Đức Goethe', focus: 'A1-B2 & Quán từ der/die/das', coach: 'Goethe Vocab Coach' },
    fr: { flag: '🇫🇷', name: 'Tiếng Pháp DELF', focus: 'DELF A1-B2 & Đàm thoại', coach: 'Parisian Master Coach' },
    es: { flag: '🇪🇸', name: 'Tiếng Tây Ban Nha', focus: 'DELE A1-B2 & Từ vựng cốt lõi', coach: 'Madrid Vocab Coach' },
    th: { flag: '🇹🇭', name: 'Tiếng Thái Lan', focus: 'Chữ Thái & Đàm thoại Bangkok', coach: 'Bangkok Vocab Coach' },
    vi: { flag: '🇻🇳', name: 'Tiếng Việt Chuyên Sâu', focus: 'Hán Việt & Thành ngữ giao tiếp', coach: 'VocabFlow Tiếng Việt' },
  };

  const meta = langMetadata[lang] || langMetadata['en'];

  const liveRooms = [
    { key: 'REFLEX', title: 'Phản xạ từ vựng', gameMode: GameModeType.CLASSIC_QUIZ, count: 10 },
    { key: 'LISTEN', title: 'Nghe và chọn', gameMode: GameModeType.LISTENING_RUSH, count: 8 },
    { key: 'BLITZ', title: 'Dịch nhanh', gameMode: GameModeType.TRANSLATION_RUSH, count: 12 },
  ];
  return [
    {
      roomCode: `${lang.toUpperCase()}-CLASSIC`,
      title: `${meta.flag} ${meta.name} — Đại Chiến Trắc Nghiệm Phản Xạ`,
      description: `Đấu trường trắc nghiệm tiêu chuẩn 4 lựa chọn. Tranh tài tốc độ phản xạ ${meta.focus} với bảng xếp hạng realtime.`,
      languageId: lang,
      gameMode: GameModeType.CLASSIC_QUIZ,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'INTERMEDIATE',
      questionCount: 10,
      maxPlayers: 1000,
      roundDurationSec: 15,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}`,
        displayName: meta.coach,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=vocabflow_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-SURVIVAL`,
      title: `${meta.flag} ${meta.name} — Đấu Trường Sinh Tồn 3 Mạng`,
      description: `Mỗi đấu thủ có 3 mạng tim. Trả lời sai mất 1 mạng, hết tim chuyển sang Chế độ Khán giả theo dõi!`,
      languageId: lang,
      gameMode: GameModeType.SURVIVAL,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'ADVANCED',
      questionCount: 15,
      maxPlayers: 500,
      roundDurationSec: 12,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_survival`,
        displayName: `${meta.name} Arena Master`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=survival_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-DUEL`,
      title: `${meta.flag} ${meta.name} — Song Đấu 1vs1 Đối Kháng`,
      description: `Ghép cặp đấu đối kháng trực diện. So tài kiến thức ${meta.focus} từng câu với cơ chế tie-breaker công bằng.`,
      languageId: lang,
      gameMode: GameModeType.DUEL,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'INTERMEDIATE',
      questionCount: 8,
      maxPlayers: 2,
      roundDurationSec: 12,
      allowLateJoin: false,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_duel`,
        displayName: `${meta.name} Duel Arbiter`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=duel_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-TEAM`,
      title: `${meta.flag} ${meta.name} — Bang Hội Đại Chiến (Red vs Blue)`,
      description: `Chia 2 phe Đỏ / Xanh. Điểm số được chuẩn hóa công bằng theo tỷ lệ người chơi hợp lệ.`,
      languageId: lang,
      gameMode: GameModeType.TEAM_BATTLE,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'INTERMEDIATE',
      questionCount: 12,
      maxPlayers: 50,
      roundDurationSec: 15,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_team`,
        displayName: `${meta.name} Commander`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=team_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-RUSH`,
      title: `${meta.flag} ${meta.name} — Word Rush Giải Mã Ký Tự`,
      description: `Sắp xếp ký tự xáo trộn, gõ từ vựng nhanh và xử lý chuẩn hóa ký tự đa ngữ.`,
      languageId: lang,
      gameMode: GameModeType.WORD_RUSH,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'INTERMEDIATE',
      questionCount: 10,
      maxPlayers: 100,
      roundDurationSec: 20,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_rush`,
        displayName: `${meta.name} Rush Host`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=rush_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-BOSS`,
      title: `${meta.flag} ${meta.name} — Vòng Đấu Trùm (Boss Round x2 Điểm)`,
      description: `Các câu hỏi nâng cao, điểm thưởng x2. Kèm giải thích kiến thức ngữ cảnh chuyên sâu sau vòng.`,
      languageId: lang,
      gameMode: GameModeType.BOSS_ROUND,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'EXPERT',
      questionCount: 5,
      maxPlayers: 1000,
      roundDurationSec: 25,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_boss`,
        displayName: `${meta.name} Grandmaster`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=boss_${lang}`,
      },
      participants: [],
    },
    {
      roomCode: `${lang.toUpperCase()}-FINAL`,
      title: `${meta.flag} ${meta.name} — Chung Kết Quyết Đấu (Final Showdown x3 Điểm)`,
      description: `3 câu hỏi đỉnh cao định đoạt Quán Quân toàn trận với trọng số x3 điểm!`,
      languageId: lang,
      gameMode: GameModeType.FINAL_SHOWDOWN,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'EXPERT',
      questionCount: 3,
      maxPlayers: 1000,
      roundDurationSec: 20,
      allowLateJoin: true,
      isLiveMode: false,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: {
        id: `coach_${lang}_final`,
        displayName: `${meta.name} Arena Host`,
        avatar: `https://api.dicebear.com/9.x/avataaars-neutral/svg?seed=final_${lang}`,
      },
      participants: [],
    },
    ...liveRooms.map(({ key, title, gameMode, count }) => ({
      roomCode: `${lang.toUpperCase()}-LIVE-${key}`,
      title: `${title} · ${meta.name}`,
      description: `${count} câu · ${meta.focus} · Trả lời qua bình luận Live.`,
      languageId: lang,
      gameMode,
      sourceType: QuestionSourceType.SYSTEM_PRESET,
      difficulty: 'INTERMEDIATE',
      questionCount: count,
      maxPlayers: 10000,
      roundDurationSec: 20,
      allowLateJoin: true,
      isLiveMode: true,
      playerCount: 0,
      status: CustomRoomStatus.WAITING,
      visibility: RoomVisibility.PUBLIC,
      hasPassword: false,
      host: null,
      participants: [],
    })),

  ];
}

export function isStoredLiveRoom(room: { quizSettings?: unknown; maxPlayers: number; allowLateJoin: boolean }) {
  return (room.quizSettings as QuizRoomSettings | null)?.isLiveMode ?? (room.maxPlayers > 50 && room.allowLateJoin);
}

export const SYSTEM_PRESET_ROOMS = getSystemPresetRooms('en');

@Injectable()
export class CustomRoomsService {
  private readonly logger = new Logger(CustomRoomsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly questionProvider: QuestionProviderService,
    private readonly gamesService: GamesService,
    private readonly liveIntegration: LiveIntegrationService,
  ) {}

  /**
   * Generate an unambiguous 6-character room code (e.g. VF8291)
   */
  private generateRoomCode(): string {
    const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // exclude 0, 1, I, O to prevent confusion
    let code = 'VF';
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(0, chars.length)];
    }
    return code;
  }

  /**
   * User creates their own game room
   */
  private async createWithUniqueCode<T>(create: (code: string) => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = this.generateRoomCode();
      if (this.gamesService.roomManager.getRoom(code)) continue;
      try {
        return await create(code);
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      }
    }
    throw new BadRequestException('Chưa thể tạo mã phòng. Vui lòng thử lại.');
  }

  async createRoom(hostUserId: string, dto: CreateCustomRoomDto) {
    let passwordHash: string | null = null;
    if (dto.password && dto.password.trim().length > 0) {
      passwordHash = await bcrypt.hash(dto.password.trim(), 10);
    }

    if (dto.startsAt && dto.endsAt && dto.endsAt <= dto.startsAt) throw new BadRequestException('Thời gian kết thúc phải sau thời gian bắt đầu.');
    // 1. Fetch questions via Question Provider Adapter
    const questions = await this.questionProvider.getQuestionsForRoom(
      dto.sourceType || 'SYSTEM_PRESET',
      dto.sourceId,
      dto.questionCount || 10,
      dto.gameMode,
      dto.languageId || 'en',
      hostUserId,
    );

    if (questions.length === 0) {
      throw new BadRequestException('Bộ câu hỏi hiện không có câu nào khả dụng. Hãy chọn bộ khác.');
    }
    // The database unique index arbitrates concurrent room creation.
    const create = async (roomCode: string) => {
      const room = await this.prisma.customGameRoom.create({
        data: {
          roomCode,
          hostUserId,
          title: dto.title,
          description: dto.description,
          languageId: dto.languageId || 'en',
          gameMode: dto.gameMode || 'TRANSLATION_RUSH',
          visibility: dto.visibility || RoomVisibility.PUBLIC,
          passwordHash,
          status: CustomRoomStatus.WAITING,
          sourceType: dto.sourceType || 'SYSTEM_PRESET',
          sourceId: dto.sourceId,
          difficulty: dto.difficulty || 'INTERMEDIATE',
          // A selected deck can contain fewer items than requested. Use every
          // available question so room creation does not fail on small decks.
          questionCount: questions.length,
          maxPlayers: dto.maxPlayers || (dto.isLiveMode ? 10000 : 8),
          roundDurationSec: dto.roundDurationSec ?? 15,
          quizStartsAt: dto.startsAt ? new Date(dto.startsAt) : null,
          quizSettings: {
            ...(dto.endsAt && { endsAt: dto.endsAt }),
            isLiveMode: dto.isLiveMode === true,
            showAnswerAfterEach: dto.showAnswerAfterEach !== false,
            wrongPoints: dto.penaltyForWrong && !dto.isLiveMode ? 10 : 0,
          },
          quizQuestions: JSON.parse(JSON.stringify(questions)),
          allowLateJoin: dto.isLiveMode ? true : dto.allowLateJoin || false,
          penaltyForWrong: dto.penaltyForWrong || false,
          shuffleQuestions: dto.shuffleQuestions !== false,
          shuffleOptions: dto.shuffleOptions !== false,
          showAnswerAfterEach: dto.showAnswerAfterEach !== false,
          participants: {
            create: {
              userId: hostUserId,
              isHost: true,
              isReady: true,
            },
          },
        },
        include: {
          host: {
            select: { id: true, displayName: true, avatar: true },
          },
          participants: {
            include: {
              user: { select: { id: true, displayName: true, avatar: true } },
            },
          },
        },
      });
      return room;
    };

    const room = await this.createWithUniqueCode(create);
    const { roomCode } = room;

    // 3. Register in in-memory GameRoomManager for Socket.IO low latency loop
    const active = this.gamesService.roomManager.createRoom(
      roomCode,
      room.gameMode,
      room.title,
      questions,
      room.roundDurationSec,
      room.languageId,
      dto.isLiveMode || false,
      dto.isLiveMode ? true : room.allowLateJoin,
    );

    active.hostUserId = hostUserId;
    active.quizStartsAt = dto.startsAt ?? undefined;
    active.quizSettings = room.quizSettings as QuizRoomSettings;

    this.logger.log(`Custom Game Room created: #${roomCode} by User ${hostUserId} (${room.title})`);

    const { passwordHash: _, quizSettings, quizQuestions, quizResult, ...safeRoom } = room;
    return {
      ...safeRoom,
      isLiveMode: this.gamesService.roomManager.getRoom(room.roomCode)?.isLiveMode
        ?? isStoredLiveRoom(room),
      hasPassword: !!passwordHash,
    };
  }

  /**
   * List open Public rooms for the Lobby browser
   */
  async getPublicRooms(query?: { languageId?: string; gameMode?: string }) {
    const where: any = {
      visibility: RoomVisibility.PUBLIC,
      status: { in: [
        CustomRoomStatus.WAITING,
        CustomRoomStatus.STARTING,
        CustomRoomStatus.IN_PROGRESS,
        CustomRoomStatus.ROUND_SUMMARY,
        CustomRoomStatus.COMPLETED,
        CustomRoomStatus.CANCELLED,
        CustomRoomStatus.EXPIRED,
      ] },
    };

    if (query?.languageId) where.languageId = query.languageId;
    if (query?.gameMode) where.gameMode = query.gameMode;

    const rooms = await this.prisma.customGameRoom.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        host: {
          select: { id: true, displayName: true, avatar: true },
        },
        participants: {
          select: { id: true, userId: true, isReady: true, isHost: true },
        },
      },
    });

    const activeLang = query?.languageId || 'en';
    const presetsForLang = getSystemPresetRooms(activeLang);

    const matchingPresets = presetsForLang
      .filter((preset) => !query?.gameMode || preset.gameMode === query.gameMode)
      .map((preset) => {
        const room = this.gamesService.roomManager.getRoom(preset.roomCode);
        const host = room?.hostUserId ? room.players.get(room.hostUserId) : undefined;
        return {
          ...preset,
          status: room?.status === 'FINISHED' ? CustomRoomStatus.COMPLETED
            : room?.status === 'STARTING' ? CustomRoomStatus.STARTING
            : room?.status === 'ROUND_SUMMARY' ? CustomRoomStatus.ROUND_SUMMARY
            : room && room.status !== 'WAITING' ? CustomRoomStatus.IN_PROGRESS : preset.status,
          host: host ? { id: host.userId, displayName: host.displayName, avatar: host.avatar } : null,
          playerCount: room ? Array.from(room.players.values()).filter((player) =>
            player.isConnected && !player.userId.startsWith('tt_')).length : 0,
        };
      });

    const userRooms = rooms.map((r) => {
      const { passwordHash, quizSettings, quizQuestions, quizResult, ...rest } = r;
      const activeRoom = this.gamesService.roomManager.getRoom(r.roomCode);
      const status = activeRoom?.status === 'FINISHED' ? CustomRoomStatus.COMPLETED
        : activeRoom?.status === 'STARTING' ? CustomRoomStatus.STARTING
          : activeRoom?.status === 'ROUND_SUMMARY' ? CustomRoomStatus.ROUND_SUMMARY
            : activeRoom && activeRoom.status !== 'WAITING' ? CustomRoomStatus.IN_PROGRESS : r.status;
      return {
        ...rest,
        status,
        scheduledEndsAt: Number((quizSettings as QuizRoomSettings | null)?.endsAt) || null,
        isLiveMode: activeRoom?.isLiveMode
          ?? isStoredLiveRoom(r),
        hasPassword: !!passwordHash,
        playerCount: Array.from(activeRoom?.players.values() ?? [])
          .filter((player) => player.isConnected && !player.userId.startsWith('tt_')).length,
      };
    });

    return [...matchingPresets, ...userRooms];
  }

  async getMyRooms(hostUserId: string) {
    const rooms = await this.prisma.customGameRoom.findMany({
      where: { hostUserId },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        host: { select: { id: true, displayName: true, avatar: true } },
        _count: { select: { participants: true } },
      },
    });
    return rooms.map((room) => {
      const { passwordHash, quizSettings, quizQuestions, quizResult, ...safeRoom } = room;
      const active = this.gamesService.roomManager.getRoom(room.roomCode);
      const status = active?.status === 'FINISHED' ? CustomRoomStatus.COMPLETED
        : active?.status === 'STARTING' ? CustomRoomStatus.STARTING
          : active?.status === 'ROUND_SUMMARY' ? CustomRoomStatus.ROUND_SUMMARY
            : active && active.status !== 'WAITING' ? CustomRoomStatus.IN_PROGRESS : room.status;
      return {
        ...safeRoom,
        status,
        isLiveMode: active?.isLiveMode ?? isStoredLiveRoom(room),
        hasPassword: Boolean(passwordHash),
        playerCount: active
          ? Array.from(active.players.values()).filter((player) => !player.userId.startsWith('tt_')).length
          : room._count.participants,
        scheduledEndsAt: Number((quizSettings as QuizRoomSettings | null)?.endsAt) || null,
      };
    });
  }

  async getHostRoomDetails(hostUserId: string, roomCode: string) {
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: roomCode.toUpperCase() },
      include: { _count: { select: { participants: true } } },
    });
    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) throw new ForbiddenException('Chỉ chủ phòng mới xem được thống kê sự kiện.');

    const active = this.gamesService.roomManager.getRoom(room.roomCode);
    const result = (room.quizResult as any)?.final ?? room.quizResult as any;
    const liveMode = active?.isLiveMode ?? isStoredLiveRoom(room);
    const storedRanking = result?.commenterRanking?.length
      ? result.commenterRanking
      : result?.inAppRanking?.length ? result.inAppRanking : result?.ranking ?? [];
    const activeRanking = active
      ? (liveMode ? this.gamesService.roomManager.getCommenterLeaderboard(room.roomCode) : this.gamesService.roomManager.getInAppLeaderboard(room.roomCode))
      : [];
    const ranking = storedRanking.length ? storedRanking : activeRanking;
    const playedRounds = Number(result?.playedRounds ?? active?.currentRound ?? room.currentRound ?? 0);
    const answeredPlayers = ranking.filter((player: any) => Number(player.answeredCount) > 0);
    const completedPlayers = room.status === CustomRoomStatus.COMPLETED && playedRounds > 0
      ? ranking.filter((player: any) => Number(player.answeredCount) >= playedRounds) : [];
    const totalAnswered = ranking.reduce((sum: number, player: any) => sum + Number(player.answeredCount ?? 0), 0);
    const totalCorrect = ranking.reduce((sum: number, player: any) => sum + Number(player.correctCount ?? 0), 0);
    const settings = room.quizSettings as QuizRoomSettings | null;
    const roomPlayers = active ? Array.from(active.players.values()) : [];
    const participantCount = Number(result?.totalParticipants)
      || (active ? (liveMode ? activeRanking.length : roomPlayers.length) : room._count.participants);
    const topParticipants = ranking.slice(0, 10).map((player: any) => ({
      userId: player.userId,
      displayName: player.displayName,
      avatar: player.avatar,
      rank: player.rank,
      score: player.score ?? 0,
      correctCount: player.correctCount ?? 0,
      answeredCount: player.answeredCount ?? 0,
      accuracy: player.answeredCount ? Math.round((player.correctCount / player.answeredCount) * 100) : 0,
    }));

    return {
      roomCode: room.roomCode,
      title: room.title,
      status: active?.status === 'FINISHED' ? CustomRoomStatus.COMPLETED
        : active?.status === 'STARTING' ? CustomRoomStatus.STARTING
          : active && active.status !== 'WAITING' ? CustomRoomStatus.IN_PROGRESS : room.status,
      isLiveMode: liveMode,
      createdAt: room.createdAt,
      scheduledStartsAt: room.quizStartsAt,
      scheduledEndsAt: Number(settings?.endsAt) || null,
      startedAt: room.startedAt ?? (active?.matchStartedAt ? new Date(active.matchStartedAt) : null),
      finishedAt: room.finishedAt ?? (active?.finishedAt ? new Date(active.finishedAt) : null),
      durationMs: Number(result?.durationMs)
        || (room.startedAt && room.finishedAt ? room.finishedAt.getTime() - room.startedAt.getTime() : null),
      participantCount,
      completedCount: typeof result?.completedCount === 'number' ? result.completedCount : completedPlayers.length,
      answeredCount: answeredPlayers.length,
      averageAccuracy: totalAnswered ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
      playedRounds,
      totalRounds: room.questionCount,
      topParticipants,
    };
  }

  async reopenRoom(hostUserId: string, roomCode: string) {
    const room = await this.prisma.customGameRoom.findUnique({ where: { roomCode: roomCode.toUpperCase() } });
    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) throw new ForbiddenException('Chỉ chủ phòng mới được mở lại sự kiện.');
    const reopenableStatuses: CustomRoomStatus[] = [CustomRoomStatus.COMPLETED, CustomRoomStatus.CANCELLED, CustomRoomStatus.EXPIRED];
    const previous = this.gamesService.roomManager.getRoom(room.roomCode);
    if (!reopenableStatuses.includes(room.status) && previous?.status !== 'FINISHED') {
      throw new BadRequestException('Chỉ có thể mở lại sự kiện đã kết thúc.');
    }
    const questions = previous?.questions?.length ? previous.questions : (room.quizQuestions as unknown as GameQuestionPayload[] | null) ?? await this.questionProvider.getQuestionsForRoom(room.sourceType, room.sourceId ?? undefined, room.questionCount, room.gameMode, room.languageId, hostUserId);
    if (!questions.length) throw new BadRequestException('Phòng không còn bộ câu hỏi để mở lại.');
    const settings = { ...((room.quizSettings as QuizRoomSettings | null) ?? {}) };
    delete settings.endsAt;
    const isLiveMode = isStoredLiveRoom(room);
    const newRoom = await this.createWithUniqueCode((code) => this.prisma.customGameRoom.create({
      data: {
        roomCode: code,
        hostUserId,
        title: room.title,
        description: room.description,
        languageId: room.languageId,
        gameMode: room.gameMode,
        visibility: room.visibility,
        passwordHash: room.passwordHash,
        status: CustomRoomStatus.WAITING,
        sourceType: room.sourceType,
        sourceId: room.sourceId,
        difficulty: room.difficulty,
        questionCount: room.questionCount,
        maxPlayers: room.maxPlayers,
        roundDurationSec: room.roundDurationSec,
        allowLateJoin: room.allowLateJoin,
        penaltyForWrong: room.penaltyForWrong,
        shuffleQuestions: room.shuffleQuestions,
        shuffleOptions: room.shuffleOptions,
        showAnswerAfterEach: room.showAnswerAfterEach,
        quizSettings: JSON.parse(JSON.stringify({ ...settings, isLiveMode })),
        quizQuestions: JSON.parse(JSON.stringify(questions)),
        participants: { create: { userId: hostUserId, isHost: true, isReady: true } },
      },
    }));
    const active = this.gamesService.roomManager.createRoom(
      newRoom.roomCode, newRoom.gameMode, newRoom.title, questions, newRoom.roundDurationSec,
      newRoom.languageId, isLiveMode, newRoom.allowLateJoin,
    );
    active.hostUserId = hostUserId;
    active.quizSettings = { ...settings, isLiveMode };
    return { roomCode: newRoom.roomCode, gameMode: newRoom.gameMode, languageId: newRoom.languageId, isLiveMode };
  }

  /**
   * Get single room details
   */
  async getRoomByCode(roomCode: string) {
    const code = roomCode.toUpperCase();
    
    // Check dynamic presets across all languages
    for (const lang of ['zh', 'ja', 'ko', 'en', 'de', 'fr', 'es', 'th', 'vi']) {
      const preset = getSystemPresetRooms(lang).find((p) => p.roomCode === code);
      if (preset) return preset;
    }

    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: code },
      include: {
        host: {
          select: { id: true, displayName: true, avatar: true },
        },
        participants: {
          include: {
            user: { select: { id: true, displayName: true, avatar: true } },
          },
        },
      },
    });

    if (!room) {
      throw new NotFoundException(`Phòng #${roomCode} không tồn tại hoặc đã bị hủy.`);
    }

    const { passwordHash, quizSettings, quizQuestions, quizResult, ...safeRoom } = room;
    return {
      ...safeRoom,
      isLiveMode: this.gamesService.roomManager.getRoom(room.roomCode)?.isLiveMode
        ?? isStoredLiveRoom(room),
      hasPassword: !!passwordHash,
    };
  }

  /**
   * Verify password for password-protected rooms
   */
  async verifyPassword(roomCode: string, passwordAttempt: string): Promise<boolean> {
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: roomCode.toUpperCase() },
    });

    if (!room) {
      throw new NotFoundException(`Phòng #${roomCode} không tồn tại.`);
    }

    if (!room.passwordHash) {
      return true; // No password required
    }

    return await bcrypt.compare(passwordAttempt, room.passwordHash);
  }

  /**
   * Host kicks a player from Waiting Room
   */
  async kickPlayer(hostUserId: string, roomCode: string, targetUserId: string) {
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: roomCode.toUpperCase() },
    });

    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) {
      throw new ForbiddenException('Chỉ chủ phòng mới có quyền kick người chơi.');
    }
    if (hostUserId === targetUserId) {
      throw new BadRequestException('Chủ phòng không thể tự kick chính mình.');
    }

    // Remove from DB
    await this.prisma.customRoomParticipant.deleteMany({
      where: {
        roomId: room.id,
        userId: targetUserId,
      },
    });

    // Remove from in-memory room
    this.gamesService.roomManager.removePlayer(room.roomCode, targetUserId);

    return { success: true, message: 'Đã kick người chơi khỏi phòng.' };
  }

  /**
   * Send invite to friend
   */
  async inviteFriend(inviterUserId: string, roomCode: string, inviteeUserId: string) {
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: roomCode.toUpperCase() },
    });

    if (!room) throw new NotFoundException('Phòng không tồn tại.');

    const invite = await this.prisma.customRoomInvitation.create({
      data: {
        roomId: room.id,
        inviterUserId,
        inviteeUserId,
      },
      include: {
        inviter: { select: { displayName: true, avatar: true } },
        room: { select: { roomCode: true, title: true, gameMode: true } },
      },
    });

    return invite;
  }

  getLiveStatus(roomCode: string) {
    return this.liveIntegration.getLiveStatus(roomCode);
  }

  async assertLiveHost(roomCode: string, userId: string) {
    const current = this.gamesService.roomManager.getRoom(roomCode);
    const stored = current ? null : await this.prisma.customGameRoom.findUnique({ where: { roomCode: roomCode.toUpperCase() } });
    const owner = current?.hostUserId ?? stored?.hostUserId;
    const live = current?.isLiveMode ?? (stored ? isStoredLiveRoom(stored) : false);
    if (!live || !userId || owner !== userId) throw new ForbiddenException('Chỉ chủ phòng Live được quản lý kết nối.');
  }

  async connectLive(roomCode: string, provider: LiveProviderType, channelName: string) {
    const res = await this.liveIntegration.connectRoomLive(roomCode, provider, channelName);
    const room = this.gamesService.roomManager.getRoom(roomCode);
    if (room && res.success) {
      room.isLiveMode = true;
      room.liveProvider = res.provider;
    }
    return res;
  }

  async disconnectLive(roomCode: string) {
    await this.liveIntegration.disconnectRoomLive(roomCode);
    const room = this.gamesService.roomManager.getRoom(roomCode);
    if (room) {
      room.liveProvider = undefined;
    }
  }

  sendMockComment(roomCode: string, body: any) {
    return this.liveIntegration.sendMockComment(roomCode, body);
  }

  simulateBatch(roomCode: string, count?: number) {
    return this.liveIntegration.simulateAudienceBatch(roomCode, count);
  }

  ingestLiveComment(roomCode: string, payload: any) {
    return this.liveIntegration.ingestExternalComment(roomCode, payload);
  }

  /** Hosts can edit a waiting room or its saved setup after a session ends. */
  async updateRoom(hostUserId: string, roomCode: string, dto: UpdateCustomRoomDto) {
    const code = roomCode.toUpperCase();
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: code },
    });

    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) {
      throw new ForbiddenException('Chỉ chủ phòng mới có quyền chỉnh sửa thông tin phòng.');
    }
    const editableStatuses: CustomRoomStatus[] = [CustomRoomStatus.WAITING, CustomRoomStatus.COMPLETED, CustomRoomStatus.CANCELLED, CustomRoomStatus.EXPIRED];
    if (!editableStatuses.includes(room.status)) {
      throw new BadRequestException('Chỉ có thể chỉnh sửa phòng đang chờ hoặc đã kết thúc.');
    }

    const active = this.gamesService.roomManager.getRoom(code);
    if (active && (active.status !== 'WAITING' && active.status !== 'FINISHED' || active.editingQuiz)) {
      throw new BadRequestException('Không thể chỉnh sửa cấu hình khi trận đang diễn ra.');
    }
    const lockActiveRoom = active?.status === 'WAITING' ? active : null;
    if (lockActiveRoom) lockActiveRoom.editingQuiz = true;
    try {
    const requestedQuestionCount = dto.questionCount ?? room.questionCount;
    const sourceType = dto.sourceType ?? room.sourceType;
    const sourceId = dto.sourceId === undefined ? room.sourceId : dto.sourceId;
    const refreshQuestions = sourceType !== room.sourceType || sourceId !== room.sourceId || requestedQuestionCount !== room.questionCount
      || (dto.difficulty !== undefined && dto.difficulty !== room.difficulty)
      || (dto.gameMode !== undefined && dto.gameMode !== room.gameMode);
    const questions = refreshQuestions
      ? await this.questionProvider.getQuestionsForRoom(
        sourceType, sourceId ?? undefined, requestedQuestionCount,
        dto.gameMode ?? room.gameMode, room.languageId, hostUserId,
      )
      : (active?.questions ?? (room.quizQuestions as unknown as GameQuestionPayload[] | null) ?? []);
    if (refreshQuestions && !questions.length) {
      throw new BadRequestException('Không tìm được câu hỏi phù hợp cho cấu hình mới. Hãy chọn độ khó hoặc số câu khác.');
    }
    const settings: QuizRoomSettings = { ...(room.quizSettings as QuizRoomSettings | null) };
    const startsAt = dto.startsAt === undefined ? room.quizStartsAt?.getTime() ?? null : dto.startsAt;
    const currentEndsAt = Number(settings.endsAt) || null;
    const endsAt = dto.endsAt === undefined ? currentEndsAt : dto.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) {
      throw new BadRequestException('Thời gian kết thúc phải sau thời gian bắt đầu.');
    }
    if (dto.endsAt !== undefined) {
      if (endsAt === null) delete settings.endsAt;
      else settings.endsAt = endsAt;
    }
    if (dto.showAnswerAfterEach !== undefined) settings.showAnswerAfterEach = dto.showAnswerAfterEach;
    if (dto.penaltyForWrong !== undefined) settings.wrongPoints = dto.penaltyForWrong ? settings.wrongPoints || 10 : 0;

    let passwordHash = room.passwordHash;
    if (dto.password !== undefined) {
      if (dto.password && dto.password.trim().length > 0) {
        passwordHash = await bcrypt.hash(dto.password.trim(), 10);
      } else {
        passwordHash = null;
      }
    }

    const updated = await this.prisma.customGameRoom.update({
      where: { id: room.id },
      data: {
        sourceType, sourceId,
        title: dto.title !== undefined ? dto.title.trim() : room.title,
        description: dto.description !== undefined ? dto.description?.trim() : room.description,
        gameMode: dto.gameMode ?? room.gameMode,
        visibility: dto.visibility ?? room.visibility,
        passwordHash,
        difficulty: dto.difficulty ?? room.difficulty,
        questionCount: questions.length || room.questionCount,
        maxPlayers: dto.maxPlayers ?? room.maxPlayers,
        roundDurationSec: dto.roundDurationSec ?? room.roundDurationSec,
        penaltyForWrong: dto.penaltyForWrong ?? room.penaltyForWrong,
        shuffleQuestions: dto.shuffleQuestions ?? room.shuffleQuestions,
        shuffleOptions: dto.shuffleOptions ?? room.shuffleOptions,
        showAnswerAfterEach: dto.showAnswerAfterEach ?? room.showAnswerAfterEach,
        ...(refreshQuestions ? { quizQuestions: JSON.parse(JSON.stringify(questions)) } : {}),
        quizStartsAt: startsAt ? new Date(startsAt) : null,
        quizSettings: JSON.parse(JSON.stringify(settings)),
      },
      include: {
        host: {
          select: { id: true, displayName: true, avatar: true },
        },
        participants: {
          include: {
            user: { select: { id: true, displayName: true, avatar: true } },
          },
        },
      },
    });

    // Update in-memory room if present
    const memRoom = this.gamesService.roomManager.getRoom(code);
    if (memRoom) {
      if (dto.title) memRoom.title = dto.title.trim();
      if (dto.gameMode) memRoom.gameMode = dto.gameMode;
      memRoom.roundDurationSec = updated.roundDurationSec;
      memRoom.baseRoundDurationSec = updated.roundDurationSec;
      if (refreshQuestions) {
        memRoom.questions = questions;
        memRoom.totalRounds = questions.length;
      }
      memRoom.quizSettings = settings;
      memRoom.quizStartsAt = startsAt ?? undefined;
    }

    const { passwordHash: _, quizSettings, quizQuestions, quizResult, ...safeRoom } = updated;
    return {
      ...safeRoom,
      hasPassword: !!updated.passwordHash,
    };
    } finally {
      if (lockActiveRoom) lockActiveRoom.editingQuiz = false;
    }
  }

  async getQuizDraft(hostUserId: string, roomCode: string) {
    const room = await this.prisma.customGameRoom.findUnique({ where: { roomCode: roomCode.toUpperCase() } });
    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) throw new ForbiddenException('Chỉ chủ phòng được quản lý bộ câu hỏi.');
    const active = this.gamesService.roomManager.getRoom(room.roomCode);
    const questions = active?.questions ?? (room.quizQuestions as unknown as GameQuestionPayload[] | null)
      ?? await this.questionProvider.getQuestionsForRoom(
        room.sourceType, room.sourceId, room.questionCount, room.gameMode, room.languageId, room.hostUserId,
      );
    const settings = room.quizSettings as QuizRoomSettings | null;
    return { questions, startsAt: room.quizStartsAt?.getTime(), endsAt: settings?.endsAt, settings, isLiveMode: isStoredLiveRoom(room) };
  }

  async updateQuizDraft(hostUserId: string, roomCode: string, dto: UpdateQuizRoomDto) {
    const code = roomCode.toUpperCase();
    const draft = await this.getQuizDraft(hostUserId, code);
    const active = this.gamesService.roomManager.getRoom(code);
    const editableStatuses: CustomRoomStatus[] = [CustomRoomStatus.WAITING, CustomRoomStatus.COMPLETED, CustomRoomStatus.CANCELLED, CustomRoomStatus.EXPIRED];
    const room = await this.prisma.customGameRoom.findUnique({ where: { roomCode: code }, select: { status: true } });
    if (!room || !editableStatuses.includes(room.status)) {
      throw new BadRequestException('Chỉ có thể chỉnh sửa phòng đang chờ hoặc đã kết thúc.');
    }
    if (active && (active.status !== 'WAITING' && active.status !== 'FINISHED' || active.editingQuiz)) throw new BadRequestException('Ván đấu đang diễn ra.');
    if (!dto.questions.length || (dto.endsAt && dto.endsAt <= Math.max(Date.now(), dto.startsAt ?? 0))) {
      throw new BadRequestException('Cần ít nhất một câu hỏi và thời gian kết thúc hợp lệ.');
    }
    const questions = dto.questions.map((input, index) => {
      const options = input.options?.map(option => option.trim());
      const correctAnswer = options?.[input.correctOptionIndex ?? -1] ?? input.correctAnswer?.trim();
      if (!input.prompt.trim() || !correctAnswer || (options && (
        options.length < 2 || options.some(option => !option) || new Set(options).size !== options.length
        || input.correctOptionIndex === undefined || input.correctOptionIndex >= options.length
      ))) throw new BadRequestException(`Kiểm tra đáp án câu ${index + 1}.`);
      const existing = draft.questions.find(question => question.id === input.id);
      const sameAnswer = existing && existing.prompt === input.prompt.trim()
        && existing.correctOptionIndex === input.correctOptionIndex && existing.correctAnswer === input.correctAnswer
        && JSON.stringify(existing.options) === JSON.stringify(options);
      const question = {
        ...existing,
        ...input,
        id: `${code}-${index + 1}`,
        prompt: input.prompt.trim(),
        options,
        correctOptionIndex: options ? input.correctOptionIndex : undefined,
        correctAnswer,
        acceptedAnswers: [correctAnswer],
        difficulty: existing?.difficulty ?? 1,
        category: existing?.category || 'Quiz',
        direction: 'CUSTOM',
        questionType: options ? 'MULTIPLE_CHOICE' : 'TEXT',
      } satisfies GameQuestionPayload;
      if (!sameAnswer) return { ...question, targetWord: undefined, phonetic: undefined, hint: undefined };
      return { ...question, direction: existing.direction, acceptedAnswers: existing.acceptedAnswers,
        correctAnswer: existing.correctAnswer, questionType: existing.questionType };
    });
    const quizSettings: QuizRoomSettings = {
      isLiveMode: draft.isLiveMode,
      endsAt: dto.endsAt ?? undefined,
      ...(draft.isLiveMode ? {
        revealSec: dto.revealSec,
        showExplanation: dto.showExplanation,
        chartSec: dto.chartSec,
        rankingSec: dto.rankingSec,
        liveBasePoints: dto.liveBasePoints,
        speedPoints: dto.speedPoints,
      } : {
        showLeaderboard: dto.showLeaderboard,
        showAnswerAfterEach: dto.showAnswerAfterEach,
        allowSpectators: dto.allowSpectators,
        wrongPoints: dto.wrongPoints,
        gameplayFormat: dto.gameplayFormat,
        examTotalSeconds: dto.gameplayFormat === 'EXAM' ? Math.max(60, dto.examTotalSeconds ?? 600) : dto.examTotalSeconds,
        showFinalLeaderboard: dto.showFinalLeaderboard,
        useSpeedBonus: dto.useSpeedBonus,
        roundUntimed: dto.roundUntimed,
      }),
    };
    // Serialize edits with a host starting the same in-memory room.
    const lockActiveRoom = active?.status === 'WAITING' ? active : null;
    if (lockActiveRoom) lockActiveRoom.editingQuiz = true;
    try {
      const updated = await this.prisma.customGameRoom.updateMany({
        where: { roomCode: code, hostUserId, status: { in: editableStatuses } },
        data: {
          questionCount: questions.length,
          quizQuestions: JSON.parse(JSON.stringify(questions)),
          quizSettings: JSON.parse(JSON.stringify(quizSettings)),
          quizStartsAt: dto.startsAt ? new Date(dto.startsAt) : null,
          showAnswerAfterEach: dto.showAnswerAfterEach,
        },
      });
      if (!updated.count) throw new BadRequestException('Ván đấu đã bắt đầu.');
      if (lockActiveRoom) {
        lockActiveRoom.questions = questions;
        lockActiveRoom.totalRounds = questions.length;
        lockActiveRoom.quizSettings = quizSettings;
        lockActiveRoom.quizStartsAt = dto.startsAt ?? undefined;
      }
    } finally {
      if (lockActiveRoom) lockActiveRoom.editingQuiz = false;
    }
    return { success: true };
  }

  /**
   * Host deletes custom room
   */
  async deleteRoom(hostUserId: string, roomCode: string) {
    const code = roomCode.toUpperCase();
    const room = await this.prisma.customGameRoom.findUnique({
      where: { roomCode: code },
    });

    if (!room) throw new NotFoundException('Phòng không tồn tại.');
    if (room.hostUserId !== hostUserId) {
      throw new ForbiddenException('Chỉ chủ phòng mới có quyền xóa phòng.');
    }

    const active = this.gamesService.roomManager.getRoom(code);
    if (active && !['WAITING', 'FINISHED'].includes(active.status)) {
      throw new BadRequestException('Kết thúc trận đấu trước khi xóa phòng.');
    }

    await this.prisma.$transaction([
      this.prisma.customRoomInvitation.deleteMany({ where: { roomId: room.id } }),
      this.prisma.customRoomParticipant.deleteMany({ where: { roomId: room.id } }),
      this.prisma.customGameRoom.delete({ where: { id: room.id } }),
    ]);

    this.gamesService.roomManager.removeRoom(code);

    return {
      success: true,
      message: 'Đã xóa phòng đấu thành công.',
    };
  }
}

