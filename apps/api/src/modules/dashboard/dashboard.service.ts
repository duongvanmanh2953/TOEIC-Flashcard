import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async getDashboard(userId: string) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // 1. Fetch User and Profile
    const [user, profile, streak, xp] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, displayName: true, email: true, avatar: true },
      }),
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.userStreak.findUnique({ where: { userId } }),
      this.prisma.userXP.findUnique({ where: { userId } }),
    ]);

    // 2. Count Words Reviewed / Learned Today
    const todayEvents = await this.prisma.reviewEvent.findMany({
      where: {
        userId,
        reviewedAt: { gte: startOfToday },
      },
      select: { correct: true, vocabularyId: true },
    });

    const uniqueWordsToday = new Set(todayEvents.map((e) => e.vocabularyId)).size;
    const correctToday = todayEvents.filter((e) => e.correct).length;
    const accuracyToday = todayEvents.length > 0 ? Math.round((correctToday / todayEvents.length) * 100) : 100;

    // 3. Count Review Due Words
    const reviewDueCount = await this.prisma.userVocabulary.count({
      where: {
        userId,
        nextReviewAt: { lte: now },
      },
    });

    // 4. Calculate Total Words Tracked and Average Mastery
    const userVocabs = await this.prisma.userVocabulary.findMany({
      where: { userId },
      select: {
        masteryScore: true,
        status: true,
        vocabulary: { select: { id: true, word: true, shortDefinition: true, partOfSpeech: true } },
      },
    });

    const totalWordsTracked = userVocabs.length;
    const avgMastery =
      totalWordsTracked > 0
        ? Math.round(userVocabs.reduce((acc, v) => acc + v.masteryScore, 0) / totalWordsTracked)
        : 0;

    // 5. Weak Words (< 50% mastery) & Strong Words (>= 80% mastery)
    const weakWords = userVocabs
      .filter((v) => v.masteryScore < 50)
      .slice(0, 5)
      .map((v) => ({
        id: v.vocabulary.id,
        word: v.vocabulary.word,
        meaning: v.vocabulary.shortDefinition,
        masteryScore: v.masteryScore,
      }));

    const strongWords = userVocabs
      .filter((v) => v.masteryScore >= 80)
      .slice(0, 5)
      .map((v) => ({
        id: v.vocabulary.id,
        word: v.vocabulary.word,
        meaning: v.vocabulary.shortDefinition,
        masteryScore: v.masteryScore,
      }));

    const masteredCount = userVocabs.filter((v) => v.status === 'MASTERED').length;
    const learningCount = userVocabs.filter((v) => v.status === 'LEARNING' || v.status === 'REVIEW').length;

    // 6. Real 7-day activity (last 7 days from review events)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const weekEvents = await this.prisma.reviewEvent.findMany({
      where: {
        userId,
        reviewedAt: { gte: sevenDaysAgo },
      },
      select: { reviewedAt: true, correct: true },
    });

    const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const weeklyData = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

      const dayEvts = weekEvents.filter((e) => e.reviewedAt >= dayStart && e.reviewedAt <= dayEnd);
      const totalReviews = dayEvts.length;
      const correctReviews = dayEvts.filter((e) => e.correct).length;
      const retention = totalReviews > 0 ? Math.round((correctReviews / totalReviews) * 100) : 0;

      weeklyData.push({
        day: dayNames[d.getDay()],
        date: `${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`,
        reviews: totalReviews,
        retention,
      });
    }

    // 7. Real CEFR Distribution for user
    const cefrCountMap = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
    const vocabIds = userVocabs.map((uv) => uv.vocabulary.id);
    if (vocabIds.length > 0) {
      const vocabs = await this.prisma.vocabulary.findMany({
        where: { id: { in: vocabIds } },
        select: { cefrLevel: true },
      });
      for (const v of vocabs) {
        if (v.cefrLevel in cefrCountMap) {
          cefrCountMap[v.cefrLevel as keyof typeof cefrCountMap]++;
        }
      }
    }
    const totalVocabCount = Math.max(1, vocabIds.length);
    const cefrStats = [
      { level: 'A2', count: cefrCountMap.A2 + cefrCountMap.A1, percent: Math.round(((cefrCountMap.A2 + cefrCountMap.A1) / totalVocabCount) * 100), color: 'bg-emerald-500' },
      { level: 'B1', count: cefrCountMap.B1, percent: Math.round((cefrCountMap.B1 / totalVocabCount) * 100), color: 'bg-indigo-500' },
      { level: 'B2', count: cefrCountMap.B2, percent: Math.round((cefrCountMap.B2 / totalVocabCount) * 100), color: 'bg-amber-500' },
      { level: 'C1', count: cefrCountMap.C1 + cefrCountMap.C2, percent: Math.round(((cefrCountMap.C1 + cefrCountMap.C2) / totalVocabCount) * 100), color: 'bg-rose-500' },
    ];

    return {
      user: {
        id: user?.id,
        displayName: user?.displayName,
        email: user?.email,
        avatar: user?.avatar,
      },
      dailyGoal: profile?.dailyGoal || 20,
      completedToday: uniqueWordsToday,
      reviewDue: reviewDueCount,
      streak: streak?.currentStreak || 0,
      longestStreak: streak?.longestStreak || 0,
      xp: xp?.totalXP || 0,
      level: xp?.currentLevel || 1,
      accuracy: accuracyToday,
      mastery: avgMastery,
      stats: {
        totalTracked: totalWordsTracked,
        mastered: masteredCount,
        learning: learningCount,
      },
      weeklyData,
      cefrStats,
      weakWords,
      strongWords,
    };
  }

  async getHeatmap(userId: string, requestedYear?: string) {
    const parsedYear = Number(requestedYear);
    const year = Number.isInteger(parsedYear) && parsedYear >= 2000 && parsedYear <= new Date().getUTCFullYear()
      ? parsedYear
      : undefined;
    const today = new Date();
    const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    const start = year ? new Date(Date.UTC(year, 0, 1)) : new Date(todayUtc.getTime() - 29 * 86400000);
    const end = year ? new Date(Date.UTC(year + 1, 0, 1)) : new Date(todayUtc.getTime() + 86400000);

    const [reviewEvents, listeningSessions, focusSessions, studySessions] = await Promise.all([
      this.prisma.reviewEvent.findMany({
        where: { userId, reviewedAt: { gte: start, lt: end } },
        select: { reviewedAt: true, responseTimeMs: true, sessionId: true },
      }),
      this.prisma.userListeningSession.findMany({
        where: { userId, createdAt: { gte: start, lt: end }, playedSeconds: { gte: 60 } },
        select: { createdAt: true, playedSeconds: true },
      }),
      this.prisma.userFocusSession.findMany({
        where: { userId, createdAt: { gte: start, lt: end }, status: 'COMPLETED', actualMinutes: { gte: 1 } },
        select: { createdAt: true, actualMinutes: true },
      }),
      this.prisma.studySession.findMany({
        where: { userId, startedAt: { gte: start, lt: end }, completedAt: { not: null } },
        select: { startedAt: true, completedAt: true, duration: true },
      }),
    ]);

    const dayMap = new Map<string, { count: number; seconds: number }>();
    const record = (date: Date, count: number, seconds: number) => {
      const dateKey = date.toISOString().slice(0, 10);
      const day = dayMap.get(dateKey) ?? { count: 0, seconds: 0 };
      day.count += count;
      day.seconds += seconds;
      dayMap.set(dateKey, day);
    };
    for (const event of reviewEvents) record(event.reviewedAt, 1, event.sessionId ? 0 : event.responseTimeMs / 1000);
    for (const session of listeningSessions) record(session.createdAt, 1, session.playedSeconds);
    for (const session of focusSessions) record(session.createdAt, 1, session.actualMinutes * 60);
    for (const session of studySessions) {
      const elapsed = session.completedAt!.getTime() - session.startedAt.getTime();
      const seconds = session.duration ?? Math.max(0, Math.floor(elapsed / 1000));
      record(session.startedAt, 0, seconds);
    }

    const result: Array<{ date: string; count: number; minutes: number; level: number }> = [];
    const dayCount = Math.round((end.getTime() - start.getTime()) / 86400000);
    for (let i = 0; i < dayCount; i++) {
      const d = new Date(start.getTime() + i * 86400000);
      if (d > todayUtc) continue;
      const key = d.toISOString().slice(0, 10);
      const day = dayMap.get(key) ?? { count: 0, seconds: 0 };
      const minutes = Math.round(day.seconds / 60);
      const level = minutes === 0 ? 0 : minutes < 15 ? 1 : minutes < 30 ? 2 : minutes < 60 ? 3 : 4;
      result.push({ date: key, count: day.count, minutes, level });
    }

    return result;
  }
}
