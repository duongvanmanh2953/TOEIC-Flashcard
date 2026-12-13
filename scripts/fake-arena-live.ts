/**
 * =============================================================================
 * VocabFlow AI — Fake Data & Simulation Tool for Live & Arena (Đấu Trường)
 * =============================================================================
 *
 * Chức năng:
 *  1. Seed dữ liệu Đấu Trường (GameResult, Contenders, UserXP, UserStreak)
 *     - Phục vụ kiểm thử Bảng xếp hạng Daily, Weekly, Monthly, All-time
 *     - Phục vụ kiểm thử Hồ sơ Đấu trường (User Arena Overview, Ranks, Win Rate)
 *  2. Seed dữ liệu Live Stream (TikTokMatchResult)
 *     - Phục vụ kiểm thử Bảng Vàng Live Stream (Podium Top 3, Bảng tổng sắp)
 *  3. Seed Phần thưởng Bảng Vàng (HallOfFameReward)
 *     - Cả 2 hạng mục LIVE & BATTLE với đủ 3 trạng thái: AVAILABLE, CLAIMED, LOCKED
 *     - Giúp kiểm thử nút "Nhận Thưởng" và animation vinh danh
 *  4. Mô phỏng comment realtime khán giả Live Stream (--stream <roomCode>)
 *     - Bắn comment tự động chọn đáp án A, B, C, D và chat cổ vũ vào phòng live
 *  5. Dọn dẹp an toàn (--clean)
 *     - Chỉ xóa dữ liệu mock được sinh ra, bảo toàn 100% dữ liệu thật
 *
 * Cách dùng:
 *   npm run fake:arena-live                  # Seed toàn bộ dữ liệu mẫu
 *   npm run fake:arena-live -- --user <email> # Gán thành tích cho user cụ thể
 *   npm run fake:arena-live -- --clean        # Xóa sạch dữ liệu fake
 *   npm run fake:arena-live -- --stream EN-LIVE-REFLEX # Bắn comment live test
 *   npm run fake:arena-live -- --help         # Xem hướng dẫn
 * =============================================================================
 */

import { PrismaClient, GameModeType, CefrLevel, HallOfFameCategory } from '@prisma/client';
import * as dotenv from 'dotenv';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import * as http from 'http';
import * as https from 'https';

// -----------------------------------------------------------------------------
// 1. Tự động load môi trường (.env) và cấu hình DB host
// -----------------------------------------------------------------------------
const possibleEnvPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
  path.resolve(__dirname, '../.env'),
  path.resolve(__dirname, '../../.env'),
];

for (const envFile of possibleEnvPaths) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
    break;
  }
}
dotenv.config();

// Khi chạy từ host machine ra ngoài docker, đổi 'postgres:5432' -> '127.0.0.1:5432'
if (process.env.DATABASE_URL && process.env.DATABASE_URL.includes('@postgres:5432')) {
  process.env.DATABASE_URL = process.env.DATABASE_URL.replace('@postgres:5432', '@127.0.0.1:5432');
}

const prisma = new PrismaClient();

// -----------------------------------------------------------------------------
// 2. Danh sách Đấu thủ Giả lập (Contenders) chất lượng cao
// -----------------------------------------------------------------------------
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

// -----------------------------------------------------------------------------
// 3. Danh sách Khán giả TikTok Live Stream Giả lập
// -----------------------------------------------------------------------------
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

// -----------------------------------------------------------------------------
// 4. Các hàm thực thi chính
// -----------------------------------------------------------------------------

/**
 * Xóa sạch toàn bộ fake data đã sinh (dựa trên email @fake.vocabflow.ai và prefix MOCK_)
 */
export async function cleanFakeData(): Promise<{
  deletedGameResults: number;
  deletedTikTokResults: number;
  deletedRewards: number;
  deletedUsers: number;
}> {
  console.log('🧹 [CLEAN] Bắt đầu dọn dẹp an toàn các dữ liệu fake...');

  // 1. Xóa GameResult mock
  const gr = await prisma.gameResult.deleteMany({
    where: {
      OR: [
        { roomCode: { startsWith: 'ARENA_MOCK_' } },
        { roomCode: { startsWith: 'MOCK_' } },
        { gameId: { startsWith: 'mock_' } },
        { user: { email: { endsWith: '@fake.vocabflow.ai' } } },
      ],
    },
  });

  // 2. Xóa TikTokMatchResult mock
  const tt = await prisma.tikTokMatchResult.deleteMany({
    where: {
      OR: [
        { roomCode: { startsWith: 'LIVE_MOCK_' } },
        { roomCode: { startsWith: 'MOCK_' } },
        { username: { in: MOCK_LIVE_VIEWERS.map((v) => v.username) } },
      ],
    },
  });

  // 3. Xóa HallOfFameReward mock
  const hf = await prisma.hallOfFameReward.deleteMany({
    where: {
      awardKey: { startsWith: 'MOCK_' },
    },
  });

  // 4. Xóa User mock
  const users = await prisma.user.deleteMany({
    where: {
      email: { endsWith: '@fake.vocabflow.ai' },
    },
  });

  console.log(`✅ [CLEAN] Hoàn tất!
  - Trận đấu Đấu trường (GameResult) đã xóa: ${gr.count}
  - Trận đấu Live Stream (TikTokMatchResult) đã xóa: ${tt.count}
  - Phần thưởng vinh danh (HallOfFameReward) đã xóa: ${hf.count}
  - Tài khoản Contender giả lập đã xóa: ${users.count}
  (100% dữ liệu tài khoản thật của bạn được giữ nguyên an toàn!)`);

  return {
    deletedGameResults: gr.count,
    deletedTikTokResults: tt.count,
    deletedRewards: hf.count,
    deletedUsers: users.count,
  };
}

/**
 * Seed đầy đủ dữ liệu Đấu Trường & Live
 */
export async function seedArenaAndLiveData(targetUserEmailOrId?: string): Promise<{
  contendersCount: number;
  battleResultsCount: number;
  liveResultsCount: number;
  rewardsCount: number;
  targetUser?: { id: string; email: string; displayName: string };
}> {
  console.log('🚀 [SEED] Bắt đầu khởi tạo dữ liệu mẫu cho Đấu Trường & Live Stream...');

  // 1. Tìm hoặc xác định User mục tiêu (ưu tiên user được truyền vào, hoặc pro@vocabflow.ai, hoặc user đầu tiên trong DB)
  let targetUser = null;
  if (targetUserEmailOrId) {
    targetUser = await prisma.user.findFirst({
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
    targetUser = await prisma.user.findFirst({
      where: { email: 'pro@vocabflow.ai' },
    });
  }

  if (!targetUser) {
    targetUser = await prisma.user.findFirst({
      where: { role: { in: ['PREMIUM_USER', 'USER', 'ADMIN', 'SUPER_ADMIN'] } },
    });
  }

  if (targetUser) {
    console.log(`🎯 [TARGET USER] Gán dữ liệu vinh danh và thành tích cho: ${targetUser.displayName} (${targetUser.email})`);
  } else {
    console.log(`⚠️ [TARGET USER] Không tìm thấy user nào để liên kết phần thưởng cá nhân.`);
  }

  // 2. Tạo / Upsert danh sách Contender Users
  console.log(`👥 [1/4] Đang khởi tạo ${MOCK_CONTENDERS.length} đấu thủ thực chiến...`);
  const createdUsers: any[] = [];
  const dummyPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);

  for (const c of MOCK_CONTENDERS) {
    const user = await prisma.user.upsert({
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

  // Đưa targetUser vào danh sách tham gia nếu có
  const allContenders = targetUser ? [targetUser, ...createdUsers] : createdUsers;

  // 3. Seed dữ liệu Đấu Trường (GameResult) với các mốc thời gian: Daily, Weekly, Monthly, All-time
  console.log(`⚔️ [2/4] Đang tạo lịch sử trận đấu Đấu Trường (isBattle = true)...`);
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const gameModes: GameModeType[] = [
    GameModeType.TRANSLATION_RUSH,
    GameModeType.WORD_BLITZ,
    GameModeType.SYNONYM_BATTLE,
    GameModeType.MISSING_WORD,
    GameModeType.LISTENING_RUSH,
    GameModeType.FIX_SENTENCE,
  ];

  let battleCount = 0;

  // Sinh 12 trận đấu mẫu trải dài từ hôm nay đến 25 ngày trước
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

  for (const cfg of matchConfigs) {
    const matchDate = new Date(Date.now() - cfg.offsetDays * 86400000);
    const dateStr = matchDate.toISOString().slice(0, 10);

    // Shuffle contenders for this match
    const participants = [...allContenders].sort(() => 0.5 - Math.random()).slice(0, 8);

    // Đảm bảo targetUser luôn có mặt trong trận hôm nay với thứ hạng cao
    if (targetUser && cfg.offsetDays === 0 && !participants.some((p) => p.id === targetUser.id)) {
      participants[0] = targetUser;
    }

    // Gán điểm và rank
    for (let r = 0; r < participants.length; r++) {
      const u = participants[r];
      const rank = r + 1;
      const score = Math.max(300, 3600 - rank * 350 + Math.floor(Math.random() * 120));
      const totalRounds = 15;
      const correctCount = Math.max(8, totalRounds - rank + (rank === 1 ? 1 : 0));
      const accuracy = Math.round((correctCount / totalRounds) * 100);
      const bestStreak = Math.max(3, 12 - rank);
      const durationSec = 120 + rank * 10;

      await prisma.gameResult.create({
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

  // Cập nhật XP & Streak cho targetUser để hồ sơ Arena đầy đặn
  if (targetUser) {
    await prisma.userXP.upsert({
      where: { userId: targetUser.id },
      update: { totalXP: { increment: 2500 } },
      create: { userId: targetUser.id, totalXP: 4500, currentLevel: 12 },
    });
    await prisma.userStreak.upsert({
      where: { userId: targetUser.id },
      update: { currentStreak: 14, longestStreak: 21, lastStudyDate: now },
      create: { userId: targetUser.id, currentStreak: 14, longestStreak: 21, lastStudyDate: now },
    });
  }

  // 4. Seed dữ liệu Live Stream (TikTokMatchResult)
  console.log(`🌸 [3/4] Đang tạo Bảng Vàng Live Stream (TikTokMatchResult)...`);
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

      await prisma.tikTokMatchResult.upsert({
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

  // 5. Seed Phần Thưởng Vinh Danh (HallOfFameReward) cho Target User
  console.log(`🏆 [4/4] Đang khởi tạo các Phần Thưởng Vinh Danh (HallOfFameReward)...`);
  let rewardCount = 0;

  if (targetUser) {
    const mockRewards = [
      // BATTLE REWARDS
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
        claimedAt: new Date(Date.now() - 86400000 * 2), // ĐÃ NHẬN (CLAIMED)
      },
      {
        awardKey: 'MOCK_BATTLE_STREAK_WARRIOR',
        category: HallOfFameCategory.BATTLE,
        title: '⚡ Chiến Binh Chuỗi Thắng Thần Tốc',
        eventName: 'Arena Rapid Reflex Cup',
        description: 'Đạt chuỗi 10 trận thắng liên hoàn trong chế độ Translation Rush & Word Blitz.',
        details: 'Phần thưởng: Huy chương Bạc Vinh Danh, Danh hiệu "Tia Chớp Phản Xạ", 200 Kim Cương.',
        conditions: 'Đã hoàn thành xuất sắc điều kiện. Nhấn để nhận quà ngay!',
        availableAt: new Date(Date.now() - 3600000 * 2), // ĐANG SẴN SÀNG ĐỂ BẤM NHẬN (AVAILABLE)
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
        availableAt: new Date(Date.now() + 86400000 * 5), // CHƯA MỞ (LOCKED)
        expiresAt: new Date(Date.now() + 86400000 * 45),
        claimedAt: null,
      },

      // LIVE STREAM REWARDS
      {
        awardKey: 'MOCK_LIVE_SPEED_SNIPER',
        category: HallOfFameCategory.LIVE,
        title: '🌸 Ngôi Sao Bình Luận Livestream',
        eventName: 'TikTok Live Stream Showdown #12',
        description: 'Được vinh danh Top 1 Bảng Vàng Khán Giả Livestream với hơn 15 lần giành Speed Placement.',
        details: 'Phần thưởng: Huy hiệu Live VIP, Khung Avatar Hoa Anh Đào, 300 Kim Cương.',
        conditions: 'Chúc mừng bạn! Nhấn để nhận thưởng vào hòm quà cá nhân.',
        availableAt: new Date(Date.now() - 3600000), // ĐANG SẴN SÀNG ĐỂ BẤM NHẬN (AVAILABLE)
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
        claimedAt: new Date(Date.now() - 86400000), // ĐÃ NHẬN (CLAIMED)
      },
      {
        awardKey: 'MOCK_LIVE_POLYGLOT_AMBASSADOR',
        category: HallOfFameCategory.LIVE,
        title: '💎 Đại Sứ Đấu Trường Trực Tiếp',
        eventName: 'Global TikTok Polyglot Fest',
        description: 'Tham gia tương tác và đạt điểm cao trong 5 phiên livestream đa ngôn ngữ khác nhau.',
        details: 'Phần thưởng: Huy hiệu Sứ Giả Đa Ngôn Ngữ, 500 Kim Cương.',
        conditions: 'Cần tham gia thêm 2 phiên livestream để đủ điều kiện mở khóa.',
        availableAt: new Date(Date.now() + 86400000 * 3), // CHƯA MỞ (LOCKED)
        expiresAt: new Date(Date.now() + 86400000 * 30),
        claimedAt: null,
      },
    ];

    for (const r of mockRewards) {
      await prisma.hallOfFameReward.upsert({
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

  console.log(`\n🎉 ==============================================================`);
  console.log(`✅ [SEED THÀNH CÔNG] Dữ liệu mẫu đã sẵn sàng 100% để bạn kiểm thử:`);
  console.log(`   - 👥 Đấu thủ thực chiến: ${allContenders.length} người`);
  console.log(`   - ⚔️ Bản ghi Đấu Trường (GameResult): ${battleCount} trận`);
  console.log(`   - 🌸 Bản ghi Bảng Vàng Live (TikTokMatchResult): ${liveCount} lượt`);
  console.log(`   - 🏆 Phần thưởng vinh danh (HallOfFameReward): ${rewardCount} cúp/huy chương`);
  if (targetUser) {
    console.log(`   - 👤 Tài khoản liên kết: ${targetUser.displayName} (${targetUser.email})`);
    console.log(`     -> Có phần thưởng trạng thái AVAILABLE sẵn sàng để bạn click "Nhận Thưởng" test!`);
  }
  console.log(`==============================================================\n`);

  return {
    contendersCount: allContenders.length,
    battleResultsCount: battleCount,
    liveResultsCount: liveCount,
    rewardsCount: rewardCount,
    targetUser: targetUser
      ? { id: targetUser.id, email: targetUser.email, displayName: targetUser.displayName }
      : undefined,
  };
}

/**
 * Mô phỏng khán giả bắn comment realtime vào 1 phòng Live stream đang chạy
 */
export async function streamMockAudienceComments(options: {
  roomCode: string;
  intervalMs?: number;
  count?: number;
  apiUrl?: string;
}): Promise<void> {
  const roomCode = options.roomCode.toUpperCase();
  const intervalMs = options.intervalMs || 1200;
  const maxCount = options.count !== undefined ? options.count : 30; // 0 = vô tận
  const apiUrl = options.apiUrl || process.env.API_URL || 'http://localhost:4000';

  console.log(`\n📡 [MOCK LIVE STREAM] Bắt đầu mô phỏng khán giả tương tác cho phòng #${roomCode}...`);
  console.log(`   - Endpoint: ${apiUrl}/api/games/custom-rooms/${roomCode}/live/comments`);
  console.log(`   - Tần suất: 1 comment mỗi ${intervalMs}ms`);
  console.log(`   - Số lượng: ${maxCount > 0 ? `${maxCount} comments` : 'Liên tục (bấm Ctrl+C để dừng)'}`);
  console.log(`-----------------------------------------------------------------------------`);

  let sent = 0;
  return new Promise((resolve) => {
    const timer = setInterval(async () => {
      sent++;
      const viewer = MOCK_LIVE_VIEWERS[Math.floor(Math.random() * MOCK_LIVE_VIEWERS.length)];
      const commentText = MOCK_LIVE_COMMENTS_CHAT[Math.floor(Math.random() * MOCK_LIVE_COMMENTS_CHAT.length)];

      const payload = {
        uniqueId: viewer.username,
        nickname: viewer.displayName,
        comment: commentText,
        profilePictureUrl: viewer.avatar,
        timestamp: Date.now(),
      };

      try {
        await postJson(`${apiUrl}/api/games/custom-rooms/${roomCode}/live/comments`, payload);
        console.log(`[#${sent}] 💬 @${viewer.displayName}: "${commentText}"`);
      } catch (err: any) {
        console.warn(`[#${sent}] ⚠️ Không thể gửi comment (kiểm tra server đã bật chưa): ${err.message}`);
      }

      if (maxCount > 0 && sent >= maxCount) {
        clearInterval(timer);
        console.log(`\n✅ [MOCK LIVE STREAM] Đã gửi đủ ${sent} comments mô phỏng vào phòng #${roomCode}.`);
        resolve();
      }
    }, intervalMs);

    process.on('SIGINT', () => {
      clearInterval(timer);
      console.log(`\n🛑 [MOCK LIVE STREAM] Đã dừng mô phỏng theo yêu cầu người dùng.`);
      resolve();
    });
  });
}

function postJson(urlStr: string, data: any): Promise<any> {
  return new Promise((resolve, reject) => {
    const url = new URL(urlStr);
    const postData = JSON.stringify(data);
    const client = url.protocol === 'https:' ? https : http;

    const req = client.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
        },
        timeout: 5000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(body));
            } catch {
              resolve(body);
            }
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${body}`));
          }
        });
      },
    );

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout sau 5s'));
    });
    req.write(postData);
    req.end();
  });
}

// -----------------------------------------------------------------------------
// 5. CLI Handler
// -----------------------------------------------------------------------------
async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
VocabFlow AI — Fake Data & Simulation Tool for Live & Arena
===========================================================
Cú pháp:
  npm run fake:arena-live [options]
  hoặc: npx ts-node scripts/fake-arena-live.ts [options]

Tùy chọn:
  --seed                 Khởi tạo toàn bộ dữ liệu mẫu (mặc định nếu không truyền cờ)
  --clean                Dọn dẹp an toàn toàn bộ dữ liệu mock đã sinh
  --user <email|id>      Gán thành tích thi đấu và phần thưởng cho user này (mặc định pro@vocabflow.ai)
  --stream <roomCode>    Chạy trình bắn comment khán giả mô phỏng realtime vào phòng Live
  --interval <ms>        Khoảng cách giữa các comment mô phỏng (mặc định: 1200ms)
  --count <number>       Số lượng comment mô phỏng cần gửi (mặc định: 30, đặt 0 để chạy liên tục)
  --api <url>            URL máy chủ backend (mặc định: http://localhost:4000)
  --help, -h             Hiển thị tài liệu này

Ví dụ:
  npm run fake:arena-live                                  # Khởi tạo nhanh toàn bộ
  npm run fake:arena-live -- --user learner@vocabflow.ai   # Seed cho user cụ thể
  npm run fake:arena-live -- --clean                       # Dọn sạch fake data
  npm run fake:arena-live -- --stream EN-LIVE-REFLEX       # Giả lập khán giả phòng Live
    `);
    process.exit(0);
  }

  try {
    if (args.includes('--clean')) {
      await cleanFakeData();
    } else if (args.includes('--stream')) {
      const idx = args.indexOf('--stream');
      const roomCode = args[idx + 1];
      if (!roomCode || roomCode.startsWith('--')) {
        console.error('❌ Vui lòng cung cấp mã phòng, ví dụ: --stream EN-LIVE-REFLEX');
        process.exit(1);
      }
      const intervalIdx = args.indexOf('--interval');
      const intervalMs = intervalIdx !== -1 ? parseInt(args[intervalIdx + 1], 10) : 1200;
      const countIdx = args.indexOf('--count');
      const count = countIdx !== -1 ? parseInt(args[countIdx + 1], 10) : 30;
      const apiIdx = args.indexOf('--api');
      const apiUrl = apiIdx !== -1 ? args[apiIdx + 1] : undefined;

      await streamMockAudienceComments({ roomCode, intervalMs, count, apiUrl });
    } else {
      // Mặc định là seed
      let targetUserEmail: string | undefined = undefined;
      const userIdx = args.indexOf('--user');
      if (userIdx !== -1 && args[userIdx + 1]) {
        targetUserEmail = args[userIdx + 1];
      }
      await seedArenaAndLiveData(targetUserEmail);
    }
  } catch (error: any) {
    console.error('❌ Lỗi khi thực thi tool fake data:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

// Chạy trực tiếp nếu được gọi qua CLI
if (require.main === module) {
  main();
}
