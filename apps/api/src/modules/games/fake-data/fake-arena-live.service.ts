import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { GameModeType, CefrLevel, HallOfFameCategory } from '@prisma/client';
import { LiveIntegrationService } from '../live-integration/live-integration.service';

const MOCK_CONTENDERS = [
  {
    code: 'c01',
    email: 'mock_c01@fake.vocabflow.ai',
    displayName: 'Minh Triết · IELTS 8.5 🎯',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
    englishLevel: CefrLevel.C1,
    currentStreak: 16,
    longestStreak: 25,
    baseScore: 3650,
  },
  {
    code: 'c02',
    email: 'mock_c02@fake.vocabflow.ai',
    displayName: 'Sarah Jenkins 🇬🇧',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
    englishLevel: CefrLevel.C1,
    currentStreak: 12,
    longestStreak: 18,
    baseScore: 3340,
  },
  {
    code: 'c03',
    email: 'mock_c03@fake.vocabflow.ai',
    displayName: 'Kenji Sato 🇯🇵',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
    englishLevel: CefrLevel.B2,
    currentStreak: 9,
    longestStreak: 14,
    baseScore: 2980,
  },
  {
    code: 'c04',
    email: 'mock_c04@fake.vocabflow.ai',
    displayName: 'Hải Đăng · Speed Master ⚡',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
    englishLevel: CefrLevel.B2,
    currentStreak: 8,
    longestStreak: 15,
    baseScore: 2750,
  },
  {
    code: 'c05',
    email: 'mock_c05@fake.vocabflow.ai',
    displayName: 'Elena Rostova 🇷🇺',
    avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150',
    englishLevel: CefrLevel.B2,
    currentStreak: 7,
    longestStreak: 11,
    baseScore: 2520,
  },
  {
    code: 'c06',
    email: 'mock_c06@fake.vocabflow.ai',
    displayName: 'Bảo Châu · TOEIC 990 🏆',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
    englishLevel: CefrLevel.B2,
    currentStreak: 6,
    longestStreak: 12,
    baseScore: 2310,
  },
  {
    code: 'c07',
    email: 'mock_c07@fake.vocabflow.ai',
    displayName: 'Liam O’Connor 🇮🇪',
    avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150',
    englishLevel: CefrLevel.B1,
    currentStreak: 5,
    longestStreak: 9,
    baseScore: 2120,
  },
  {
    code: 'c08',
    email: 'mock_c08@fake.vocabflow.ai',
    displayName: 'Phương Linh · Vocab Queen 👑',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=150',
    englishLevel: CefrLevel.B1,
    currentStreak: 4,
    longestStreak: 8,
    baseScore: 1950,
  },
  {
    code: 'c09',
    email: 'mock_c09@fake.vocabflow.ai',
    displayName: 'Lucas Silva 🇧🇷',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150',
    englishLevel: CefrLevel.B1,
    currentStreak: 4,
    longestStreak: 7,
    baseScore: 1780,
  },
  {
    code: 'c10',
    email: 'mock_c10@fake.vocabflow.ai',
    displayName: 'Tuấn Kiệt · Blitz King 🚀',
    avatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=150',
    englishLevel: CefrLevel.A2,
    currentStreak: 3,
    longestStreak: 6,
    baseScore: 1610,
  },
  {
    code: 'c11',
    email: 'mock_c11@fake.vocabflow.ai',
    displayName: 'Khánh Vy · Polyglot 🌸',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150',
    englishLevel: CefrLevel.C1,
    currentStreak: 11,
    longestStreak: 20,
    baseScore: 2880,
  },
  {
    code: 'c12',
    email: 'mock_c12@fake.vocabflow.ai',
    displayName: 'Alexandre Dubois 🇫🇷',
    avatar: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=150',
    englishLevel: CefrLevel.B2,
    currentStreak: 6,
    longestStreak: 10,
    baseScore: 2240,
  },
];

const MOCK_LIVE_VIEWERS = [
  { username: 'linh_tokyo', displayName: 'Linh Tokyo 🌸', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=linh', score: 3820, correctCount: 22, speedPlacements: 14 },
  { username: 'hoang_toeic900', displayName: 'Hoàng 990 TOEIC 🎯', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=hoang', score: 3450, correctCount: 20, speedPlacements: 11 },
  { username: 'minh_reflex', displayName: 'Minh Phản Xạ Thần Tốc ⚡', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=minh', score: 3120, correctCount: 18, speedPlacements: 9 },
  { username: 'mai_kpop', displayName: 'Mai Mai Kimchi 🇰🇷', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=mai', score: 2840, correctCount: 17, speedPlacements: 7 },
  { username: 'tuan_polyglot', displayName: 'Tuấn Đa Ngôn Ngữ 🌐', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=tuan', score: 2610, correctCount: 15, speedPlacements: 6 },
  { username: 'phuong_hsk', displayName: 'Phương HSK & IELTS 📚', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=phuong', score: 2380, correctCount: 14, speedPlacements: 5 },
  { username: 'duc_vocab', displayName: 'Đức Chiến Thần Từ Vựng 🔥', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=duc', score: 2190, correctCount: 13, speedPlacements: 4 },
  { username: 'lan_bangkok', displayName: 'Lan Thái Lan 🇹🇭', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=lan', score: 1980, correctCount: 12, speedPlacements: 3 },
  { username: 'nam_ielts8', displayName: 'Nam IELTS 8.0 🚀', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=nam', score: 1820, correctCount: 11, speedPlacements: 3 },
  { username: 'hang_cute', displayName: 'Hằng Chăm Chỉ Mỗi Ngày 📖', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=hang', score: 1670, correctCount: 10, speedPlacements: 2 },
  { username: 'quang_saigon', displayName: 'Quang Sài Gòn ☕', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=quang', score: 1510, correctCount: 9, speedPlacements: 2 },
  { username: 'thao_japan', displayName: 'Thảo Du Học Sinh ⛩️', avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=thao', score: 1390, correctCount: 8, speedPlacements: 1 },
];

export const MOCK_LIVE_COMMENTS_CHAT = [
  'A nha thầy ơi! Chắc chắn là A 🔥',
  'chọn A chắc cú rồi ae ơi, trúng tủ luôn!',
  'Chọn B nè mọi người, từ này hay gặp trong TOEIC Part 5!',
  'đáp án B uy tín luôn, không trượt đi đâu được',
  'C nhé, synonym của từ này rõ ràng quá!',
  'bác nào chọn C giống tui ko, phân vân giữa B và C quá',
  'D nha, em vừa ôn hôm qua xong 👍',
  'thầy ơi cho em vào top với haha, đua mướt mồ hôi',
  'vừa húp xong bát phở vào đua top cùng anh em',
  'tay bấm A mà tim đập thình thịch haha',
  'A chắc luôn không trượt đi đâu được 🎯',
  'B nhé cả nhà, cụm collocation quen thuộc lắm',
  'cố lên nào sắp vào top 3 rồi ae',
  'C nha, tự tin 100%!',
  'câu này từ vựng quen lắm, gặp hoài trong đề ETS',
  'D nha host ơiii 🎉',
  'A',
  'B',
  'C',
  'D',
  '1',
  '2',
  '3',
  '4',
  'Đáp án A chuẩn rồi!',
  'Câu này lừa ghê, suýt chọn C haha',
  'Phòng đông vui quá, lên top nào anh em!',
  'Chào cả nhà nha, vừa tan ca vào chiến luôn ☕',
  'Hello mn, hôm nay quyết tâm giật top 3!',
  'Ai kéo rank cùng mình không nèee 🔥',
  'Đang chuỗi 8 câu đúng rồi, tay run quá haha',
  'Bấm nhầm cay thật chứ :(((',
  'Câu này dễ thở hơn câu trước nhiều!',
  'Từ này mới gặp lần đầu luôn á, note lại ngay 📝',
  'Suýt nữa thì chọn nhầm C haha, may đọc kĩ đề',
  'Top 1 bắn nhanh như hack vậy trời 😱',
  'Team TOEIC 800+ điểm danh cái nàooo 🎯',
  'Hôm nay host chọn nhạc nền chiến thật sự 🎵',
  'Cố lên anh em, còn mấy câu nữa là lên bảng vàng rồi!',
  'App mượt quá, hiệu ứng softglass nhìn mê ghê ✨',
  'Vừa học flashcard ban chiều xong, gặp ngay câu này ez game!',
  'Thầy giải thích chi tiết quá, hiểu bài ngay 👍',
  'Ui sao câu này tỉ lệ chọn B cao thế nhờ?',
  'Chuỗi thắng 12 rồi, ai cản em lại vớiii 🚀',
  'Chào người anh em cùng bàn nha 👋',
  'Gắng câu sau gỡ lại điểm anh em ơi',
  'Đỉnh chóp luôn mn ơi, cố lênnn!',
  'Phản xạ 0.5s đỉnh thật sự!',
  'Hôm nay được bao nhiêu XP rồi mn?',
  'Có ai thi đợt tháng 12 tới không?',
  'Ôi quả đáp án lừa tình ghê, bẫy Part 5 kinh điển 😂',
  'Đã thả 100 tim cho live nha host ❤️❤️❤️',
  'Ai giải thích giúp mình từ này với ạ',
  'Mai thi rồi nay vào test phản xạ tí cho đỡ run',
  'Chiến tiếp đê host ơiiii 🎉🎉',
];

@Injectable()
export class FakeArenaLiveService {
  private readonly logger = new Logger(FakeArenaLiveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly liveIntegration: LiveIntegrationService,
  ) {}

  async getSummary() {
    const [battleCount, liveCount, rewardsCount, contendersCount] = await Promise.all([
      this.prisma.gameResult.count({ where: { isBattle: true } }),
      this.prisma.tikTokMatchResult.count(),
      this.prisma.hallOfFameReward.count(),
      this.prisma.user.count({ where: { email: { endsWith: '@fake.vocabflow.ai' } } }),
    ]);

    return {
      battleMatches: battleCount,
      liveStreamMatches: liveCount,
      hallOfFameRewards: rewardsCount,
      mockContenders: contendersCount,
    };
  }

  async cleanFakeData() {
    this.logger.log('Starting safe cleanup of fake arena and live data...');

    const [gr, tt, hf, users] = await Promise.all([
      this.prisma.gameResult.deleteMany({
        where: {
          OR: [
            { roomCode: { startsWith: 'ARENA_MOCK_' } },
            { roomCode: { startsWith: 'MOCK_' } },
            { gameId: { startsWith: 'mock_' } },
            { user: { email: { endsWith: '@fake.vocabflow.ai' } } },
          ],
        },
      }),
      this.prisma.tikTokMatchResult.deleteMany({
        where: {
          OR: [
            { roomCode: { startsWith: 'LIVE_MOCK_' } },
            { roomCode: { startsWith: 'MOCK_' } },
            { username: { in: MOCK_LIVE_VIEWERS.map((v) => v.username) } },
          ],
        },
      }),
      this.prisma.hallOfFameReward.deleteMany({
        where: {
          awardKey: { startsWith: 'MOCK_' },
        },
      }),
      this.prisma.user.deleteMany({
        where: {
          email: { endsWith: '@fake.vocabflow.ai' },
        },
      }),
    ]);

    return {
      deletedGameResults: gr.count,
      deletedTikTokResults: tt.count,
      deletedRewards: hf.count,
      deletedUsers: users.count,
    };
  }

  async seedData(targetUserEmailOrId?: string) {
    this.logger.log(`Seeding fake arena & live data (target: ${targetUserEmailOrId || 'pro@vocabflow.ai'})...`);

    // 1. Target user resolution
    let targetUser = null;
    if (targetUserEmailOrId) {
      targetUser = await this.prisma.user.findFirst({
        where: {
          OR: [
            { email: targetUserEmailOrId },
            { id: targetUserEmailOrId },
            { username: targetUserEmailOrId },
          ],
        },
      });
    }

    if (!targetUser) {
      targetUser = await this.prisma.user.findFirst({
        where: { email: 'pro@vocabflow.ai' },
      });
    }

    if (!targetUser) {
      targetUser = await this.prisma.user.findFirst({
        where: { role: { in: ['PREMIUM_USER', 'USER', 'ADMIN', 'SUPER_ADMIN'] } },
      });
    }

    // 2. Upsert Contenders
    const createdUsers: any[] = [];
    const dummyPasswordHash = '$2b$10$epOzJ6f9f6eW0vO2K6n3ceX35N5oGgXU0G3k8J/3eT209YjU0g8p6';

    for (const c of MOCK_CONTENDERS) {
      const user = await this.prisma.user.upsert({
        where: { email: c.email },
        update: {
          displayName: c.displayName,
          avatar: c.avatar,
        },
        create: {
          email: c.email,
          username: c.code,
          displayName: c.displayName,
          avatar: c.avatar,
          passwordHash: dummyPasswordHash,
          profile: {
            create: {
              englishLevel: c.englishLevel,
              targetLevel: CefrLevel.C2,
              learningGoal: 'Đấu trường phản xạ TOEIC & IELTS',
            },
          },
          streak: {
            create: {
              currentStreak: c.currentStreak,
              longestStreak: c.longestStreak,
              lastStudyDate: new Date(),
            },
          },
          xp: {
            create: {
              totalXP: c.baseScore * 2,
              currentLevel: Math.floor(c.baseScore / 300) + 1,
            },
          },
        },
      });
      createdUsers.push(user);
    }

    const allContenders = targetUser ? [targetUser, ...createdUsers] : createdUsers;

    // 3. Battle Game Results
    const matchConfigs = [
      { offsetDays: 0, room: 'ARENA_MOCK_DAILY_01', mode: GameModeType.TRANSLATION_RUSH },
      { offsetDays: 0, room: 'ARENA_MOCK_DAILY_02', mode: GameModeType.WORD_BLITZ },
      { offsetDays: 0, room: 'ARENA_MOCK_DAILY_03', mode: GameModeType.SYNONYM_BATTLE },
      { offsetDays: 1, room: 'ARENA_MOCK_YESTERDAY_01', mode: GameModeType.MISSING_WORD },
      { offsetDays: 2, room: 'ARENA_MOCK_WEEK_01', mode: GameModeType.LISTENING_RUSH },
      { offsetDays: 4, room: 'ARENA_MOCK_WEEK_02', mode: GameModeType.FIX_SENTENCE },
      { offsetDays: 6, room: 'ARENA_MOCK_WEEK_03', mode: GameModeType.TRANSLATION_RUSH },
      { offsetDays: 10, room: 'ARENA_MOCK_MONTH_01', mode: GameModeType.WORD_BLITZ },
      { offsetDays: 15, room: 'ARENA_MOCK_MONTH_02', mode: GameModeType.SYNONYM_BATTLE },
      { offsetDays: 22, room: 'ARENA_MOCK_MONTH_03', mode: GameModeType.MISSING_WORD },
    ];

    let battleCount = 0;
    for (const cfg of matchConfigs) {
      const matchDate = new Date(Date.now() - cfg.offsetDays * 86400000);
      const dateStr = matchDate.toISOString().slice(0, 10);
      const participants = [...allContenders].sort(() => 0.5 - Math.random()).slice(0, 8);

      if (targetUser && cfg.offsetDays === 0 && !participants.some((p) => p.id === targetUser.id)) {
        participants[0] = targetUser;
      }

      for (let r = 0; r < participants.length; r++) {
        const u = participants[r];
        const rank = r + 1;
        const score = Math.max(300, 3600 - rank * 350 + Math.floor(Math.random() * 120));
        const totalRounds = 15;
        const correctCount = Math.max(8, totalRounds - rank + (rank === 1 ? 1 : 0));
        const accuracy = Math.round((correctCount / totalRounds) * 100);
        const bestStreak = Math.max(3, 12 - rank);
        const durationSec = 120 + rank * 10;

        await this.prisma.gameResult.create({
          data: {
            gameId: `mock_game_${cfg.room}_${r}`,
            gameMode: cfg.mode,
            roomCode: cfg.room,
            isBattle: true,
            date: dateStr,
            userId: u.id,
            rank,
            score,
            correctCount,
            totalRounds,
            accuracy,
            bestStreak,
            durationSec,
            createdAt: matchDate,
          },
        });
        battleCount++;
      }
    }

    // 4. TikTok Live Results
    const liveRooms = [
      { roomCode: 'LIVE_MOCK_TOEIC_990', offsetDays: 0 },
      { roomCode: 'LIVE_MOCK_SPEED_REFLEX', offsetDays: 1 },
      { roomCode: 'LIVE_MOCK_POLYGLOT_WAR', offsetDays: 3 },
      { roomCode: 'LIVE_MOCK_VOCAB_CHALLENGE', offsetDays: 8 },
      { roomCode: 'LIVE_MOCK_MIDNIGHT_BATTLE', offsetDays: 18 },
    ];

    let liveCount = 0;
    for (const lr of liveRooms) {
      const finishedAt = new Date(Date.now() - lr.offsetDays * 86400000);
      const viewers = [...MOCK_LIVE_VIEWERS].sort(() => 0.5 - Math.random());

      for (let idx = 0; idx < viewers.length; idx++) {
        const v = viewers[idx];
        const score = Math.max(300, v.score - idx * 180 + Math.floor(Math.random() * 80));
        const speedPlacements = Math.max(0, v.speedPlacements - Math.floor(idx / 2));
        const correctCount = Math.max(5, v.correctCount - Math.floor(idx / 2));

        await this.prisma.tikTokMatchResult.upsert({
          where: {
            roomCode_finishedAt_username: {
              roomCode: lr.roomCode,
              finishedAt,
              username: v.username,
            },
          },
          update: {
            score,
            correctCount,
            speedPlacements,
            displayName: v.displayName,
            avatar: v.avatar,
          },
          create: {
            roomCode: lr.roomCode,
            finishedAt,
            username: v.username,
            displayName: v.displayName,
            avatar: v.avatar,
            score,
            correctCount,
            speedPlacements,
          },
        });
        liveCount++;
      }
    }

    // 5. Hall of Fame Rewards
    let rewardCount = 0;
    if (targetUser) {
      const mockRewards = [
        {
          awardKey: 'MOCK_BATTLE_SEASON_CHAMPION',
          category: HallOfFameCategory.BATTLE,
          title: '🏆 Quán Quân Đấu Trường Mùa 1',
          eventName: 'Arena Season 1 Championship',
          description: 'Đạt Top 1 Bảng Vàng Đấu Trường 7 ngày liên tiếp với độ chính xác > 90%.',
          details: 'Phần thưởng danh dự: Cup Vàng Astral vĩnh viễn, Khung Avatar Quán Quân, 500 Kim Cương.',
          conditions: 'Dành riêng cho đấu thủ dẫn đầu BXH Đấu trường.',
          availableAt: new Date(Date.now() - 86400000 * 5),
          expiresAt: new Date(Date.now() + 86400000 * 30),
          claimedAt: new Date(Date.now() - 86400000 * 2),
        },
        {
          awardKey: 'MOCK_BATTLE_STREAK_WARRIOR',
          category: HallOfFameCategory.BATTLE,
          title: '⚡ Chiến Binh Chuỗi Thắng Thần Tốc',
          eventName: 'Arena Rapid Reflex Cup',
          description: 'Đạt chuỗi 10 trận thắng liên hoàn trong chế độ Translation Rush & Word Blitz.',
          details: 'Phần thưởng: Huy chương Bạc Vinh Danh, Danh hiệu "Tia Chớp Phản Xạ", 200 Kim Cương.',
          conditions: 'Đã hoàn thành xuất sắc điều kiện. Nhấn để nhận quà ngay!',
          availableAt: new Date(Date.now() - 3600000 * 2),
          expiresAt: new Date(Date.now() + 86400000 * 14),
          claimedAt: null,
        },
        {
          awardKey: 'MOCK_BATTLE_TITAN_LEGEND',
          category: HallOfFameCategory.BATTLE,
          title: '🔥 Huyền Thoại Đấu Trường Bất Tử',
          eventName: 'Grand Master Arena 2026',
          description: 'Vượt qua 50 đối thủ trong Survival Arena 3 Mạng Tim mà không để mất tim nào.',
          details: 'Phần thưởng: Vương miện Đấu Trường Tối Thượng, 1000 Kim Cương.',
          conditions: 'Yêu cầu mở khóa vào tuần tới khi mùa giải chính thức khởi tranh.',
          availableAt: new Date(Date.now() + 86400000 * 5),
          expiresAt: new Date(Date.now() + 86400000 * 45),
          claimedAt: null,
        },
        {
          awardKey: 'MOCK_LIVE_SPEED_SNIPER',
          category: HallOfFameCategory.LIVE,
          title: '🌸 Ngôi Sao Bình Luận Livestream',
          eventName: 'TikTok Live Stream Showdown #12',
          description: 'Được vinh danh Top 1 Bảng Vàng Khán Giả Livestream với hơn 15 lần giành Speed Placement.',
          details: 'Phần thưởng: Huy hiệu Live VIP, Khung Avatar Hoa Anh Đào, 300 Kim Cương.',
          conditions: 'Chúc mừng bạn! Nhấn để nhận thưởng vào hòm quà cá nhân.',
          availableAt: new Date(Date.now() - 3600000),
          expiresAt: new Date(Date.now() + 86400000 * 7),
          claimedAt: null,
        },
        {
          awardKey: 'MOCK_LIVE_FAIRPLAY_CHAMPION',
          category: HallOfFameCategory.LIVE,
          title: '🎯 Xạ Thủ Bấm Nhanh Live Master',
          eventName: 'Weekly TikTok Live Battle',
          description: 'Khán giả có câu trả lời nhanh nhất và chính xác nhất phiên livestream tối thứ 7.',
          details: 'Phần thưởng: Cúp Đồng TikTok Arena, 150 Kim Cương.',
          conditions: 'Đã nhận thành công vào bộ sưu tập cá nhân.',
          availableAt: new Date(Date.now() - 86400000 * 3),
          expiresAt: new Date(Date.now() + 86400000 * 10),
          claimedAt: new Date(Date.now() - 86400000),
        },
        {
          awardKey: 'MOCK_LIVE_POLYGLOT_AMBASSADOR',
          category: HallOfFameCategory.LIVE,
          title: '💎 Đại Sứ Đấu Trường Trực Tiếp',
          eventName: 'Global TikTok Polyglot Fest',
          description: 'Tham gia tương tác và đạt điểm cao trong 5 phiên livestream đa ngôn ngữ khác nhau.',
          details: 'Phần thưởng: Huy hiệu Sứ Giả Đa Ngôn Ngữ, 500 Kim Cương.',
          conditions: 'Cần tham gia thêm 2 phiên livestream để đủ điều kiện mở khóa.',
          availableAt: new Date(Date.now() + 86400000 * 3),
          expiresAt: new Date(Date.now() + 86400000 * 30),
          claimedAt: null,
        },
      ];

      for (const r of mockRewards) {
        await this.prisma.hallOfFameReward.upsert({
          where: {
            userId_awardKey: {
              userId: targetUser.id,
              awardKey: r.awardKey,
            },
          },
          update: {
            title: r.title,
            eventName: r.eventName,
            description: r.description,
            details: r.details,
            conditions: r.conditions,
            availableAt: r.availableAt,
            expiresAt: r.expiresAt,
            claimedAt: r.claimedAt,
          },
          create: {
            userId: targetUser.id,
            awardKey: r.awardKey,
            category: r.category,
            title: r.title,
            eventName: r.eventName,
            description: r.description,
            details: r.details,
            conditions: r.conditions,
            availableAt: r.availableAt,
            expiresAt: r.expiresAt,
            claimedAt: r.claimedAt,
          },
        });
        rewardCount++;
      }
    }

    return {
      contendersCount: allContenders.length,
      battleMatchesCount: battleCount,
      liveMatchesCount: liveCount,
      rewardsCount: rewardCount,
      targetUser: targetUser
        ? { id: targetUser.id, email: targetUser.email, displayName: targetUser.displayName }
        : null,
    };
  }

  simulateLiveBatch(roomCode: string, count: number = 8) {
    const code = roomCode.toUpperCase();
    const events = this.liveIntegration.simulateAudienceBatch(code, count);
    return {
      roomCode: code,
      simulatedCount: events.length,
      sampleEvents: events.slice(0, 3),
    };
  }
}
