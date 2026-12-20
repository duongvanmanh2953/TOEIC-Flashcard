import '@vocabflow/shared/src/components/arena/arena-identity.css';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import api from '../lib/api';
import { useAuth, isProUser } from '../contexts/AuthContext';
import { useTranslation } from '../i18n';
import { useLearningContext } from '../contexts/LearningContext';
import { idbGetWords } from '../lib/idb';
import { GlassCard } from '../components/common/GlassCard';
import { CountryFlag } from '../components/language/CountryFlag';
import { MemoryRescueCard } from '../components/dashboard/MemoryRescueCard';
import type { ArenaLobbyHours } from '@vocabflow/shared';
import { QuotaMeter } from '../components/common/QuotaMeter';
import { PremiumBadge } from '../components/common/PremiumBadge';
import { ActivityHeatmap } from '@vocabflow/shared/src/components/activity/ActivityHeatmap';
import { CampaignPromotions } from '../components/campaigns/CampaignPromotions';
import type { ActivityDay } from '@vocabflow/shared';
import {
  Sparkles,
  Flame,
  Target,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Award,
  BookOpen,
  CalendarCheck,
  BarChart3,
  Layers,
  ChevronRight,
  Crown,
  Compass,
  BookCheck,
  PenTool,
  Headphones,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user, isGuest } = useAuth();
  const { t } = useTranslation();
  const { activeLanguage, activeProfile, isSwitching } = useLearningContext();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [localWords, setLocalWords] = useState<any[]>([]);
  const [memoryRescue, setMemoryRescue] = useState<any>(null);
  const [quotas, setQuotas] = useState<any>(null);
  const [roadmap, setRoadmap] = useState<any>(null);
  const [dailyPlan, setDailyPlan] = useState<any>(null);
  const [studyActivity, setStudyActivity] = useState<ActivityDay[] | null>(null);
  const [studyActivityLoading, setStudyActivityLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const arenaHours = useOutletContext<ArenaLobbyHours | null>();
  useEffect(() => {
    let isMounted = true;
    const fetchDashboard = async () => {
      try {
        const quotaEndpoint = isGuest ? '/subscriptions/guest-quotas' : '/subscriptions/my-quotas';
        const [dashRes, rescueRes, quotaRes, roadmapRes, dailyPlanRes]: any = await Promise.all([
          api.get('/dashboard', { params: { language: activeLanguage.id } }).catch(() => ({ data: {} })),
          api.get('/reviews/memory-rescue', { params: { language: activeLanguage.id } }).catch(() => ({ data: null })),
          api.get(quotaEndpoint).catch(() => ({ data: null })),
          api.get('/learning-journey/roadmap', { params: { languageId: activeLanguage.id } }).catch(() => ({ data: null })),
          api.get('/learning-journey/daily-plan', { params: { languageId: activeLanguage.id } }).catch(() => ({ data: null })),
        ]);
        if (!isMounted) return;
        setData(dashRes.data || dashRes || {});
        setMemoryRescue(rescueRes?.data || rescueRes || null);
        setQuotas(quotaRes?.data || quotaRes || null);
        setRoadmap(roadmapRes?.data || roadmapRes || null);
        setDailyPlan(dailyPlanRes?.data?.data || dailyPlanRes?.data || dailyPlanRes || null);
      } catch (err) {
        console.error('Error loading dashboard data', err);
      } finally {
        if (isMounted) setLoading(false);
      }

      // Asynchronously fetch local IndexedDB cache without blocking first paint / TTFB
      try {
        const words = await idbGetWords(user?.id, activeLanguage.id);
        if (isMounted && words) {
          setLocalWords(words);
        }
      } catch {
        // Silently tolerate local cache miss
      }
    };
    fetchDashboard();
    return () => {
      isMounted = false;
    };
  }, [isGuest, activeLanguage.id, user?.id]);

  useEffect(() => {
    let active = true;
    api.get(`/dashboard/heatmap?year=${new Date().getUTCFullYear()}`)
      .then(({ data: response }) => {
        const days = response?.data ?? response;
        if (active) setStudyActivity(Array.isArray(days) ? days : null);
      })
      .catch(() => { if (active) setStudyActivity(null); })
      .finally(() => { if (active) setStudyActivityLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  const arenaOpen = Boolean(arenaHours?.isOpen || arenaHours?.testMode);
  const arenaStatus = arenaOpen ? 'Đang mở'
    : arenaHours?.nextGameTime ? `Mở lúc ${arenaHours.nextGameTime} (giờ Việt Nam)` : '';

  // Dynamic positive greeting based on current hour
  const currentHour = new Date().getHours();
  let timeGreeting = t('dashboard.greetingMorning', 'Chào buổi sáng');
  if (currentHour >= 12 && currentHour < 18) {
    timeGreeting = t('dashboard.greetingAfternoon', 'Chào buổi chiều');
  } else if (currentHour >= 18) {
    timeGreeting = t('dashboard.greetingEvening', 'Chào buổi tối');
  }

  const dashboardStreak = data?.streak;
  const currentStreak = typeof dashboardStreak === 'number'
    ? dashboardStreak
    : dashboardStreak?.currentStreak ?? user?.streak?.currentStreak ?? activeProfile.currentStreak;
  const longestStreak = data?.longestStreak ?? dashboardStreak?.longestStreak
    ?? user?.streak?.longestStreak ?? activeProfile.longestStreak;
  const dailyGoal = activeProfile?.dailyWordGoal || data?.dailyGoal || 20;
  const completedToday = data?.completedToday || 0;
  const goalPercent = Math.min(100, Math.round((completedToday / dailyGoal) * 100));
  const roadmapProgress = roadmap && roadmap.totalNodes > 0
    ? Math.min(100, Math.round((roadmap.completedNodes / roadmap.totalNodes) * 100))
    : null;
  const reviewDue = Math.max(
    localWords.filter((w) => (w.dueAt || 0) <= Date.now()).length,
    data?.reviewDue || 0
  );

  // Real 7-day activity data from API
  const weeklyData = Array.isArray(data?.weeklyData) ? data.weeklyData : [];
  const weeklyReviewCount = weeklyData.reduce((total: number, item: any) => total + item.reviews, 0);
  const weeklyReviewDays = weeklyData.filter((item: any) => item.reviews > 0).length;
  const weeklyAccuracy = weeklyReviewCount > 0
    ? Math.round(weeklyData.reduce((total: number, item: any) => total + item.retention * item.reviews, 0) / weeklyReviewCount)
    : null;

  const maxWeeklyReviews = Math.max(...weeklyData.map((d: any) => d.reviews), 10);

  // Real CEFR Distribution from API
  const cefrStats = Array.isArray(data?.cefrStats) ? data.cefrStats : [];

  const isPro = isProUser(user) || quotas?.isPro || quotas?.tier === 'PRO';
  const effectiveTier = isPro ? 'PRO' : (quotas?.tier || 'FREE');
  const nextLessonId = dailyPlan?.nextLesson?.id;
  const nextLessonRoute = nextLessonId ? `/journey?nodeId=${encodeURIComponent(nextLessonId)}` : '/journey';
  const reviewRoute = nextLessonId ? `/review?nextLessonId=${encodeURIComponent(nextLessonId)}` : '/review';
  const primaryStudyRoute = reviewDue > 0 ? reviewRoute : nextLessonRoute;
  const primaryStudyLabel = reviewDue > 0
    ? `Bắt đầu với ${reviewDue} từ cần ôn`
    : dailyPlan?.nextLesson ? 'Bắt đầu bài học tiếp theo' : 'Chọn bài học đầu tiên';
  const productionPracticePrompt = 'Hãy làm gia sư luyện nói và viết tiếng Anh cho tôi. Yêu cầu tôi tự tạo 3 câu dùng từ hoặc ý vừa học, mỗi lần chỉ hỏi một câu. Sau khi tôi trả lời, sửa nhẹ nhàng, giải thích ngắn gọn và yêu cầu tôi nhắc lại câu tự nhiên.';
  const getDailyPlanItemRoute = (type: string) => type === 'SRS_REVIEW'
    ? reviewRoute
    : type === 'LISTENING_LAB' ? '/listening?mode=PASSIVE'
      : type === 'ACTIVE_OUTPUT' ? `/ai-tutor?prompt=${encodeURIComponent(productionPracticePrompt)}`
        : type === 'VOCAB_CAPTURE' ? '/word-bank' : nextLessonRoute;
  const arenaFeature = (
    <section className="learning-feature arena-feature arena-feature--overview" aria-labelledby="overview-feature-title">
      <div className="arena-feature-copy">
        <h2 id="overview-feature-title">{arenaOpen ? 'Đấu trường đã mở' : 'Đấu trường VocabFlow'}</h2>
        <p>So tài phản xạ ngôn ngữ với bạn bè hoặc xem các phòng đang mở.</p>
        {arenaStatus && <p className="arena-feature-status" data-open={arenaOpen}>{arenaStatus}</p>}
        <div className="arena-feature-actions">
          <Link to="/games" className="arena-action">Vào Đấu trường <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );

  return (
    <div className="dashboard-canvas w-full space-y-5 animate-fade-in">
      <CampaignPromotions />
      {loading ? <p className="dashboard-loading" role="status">Đang tải tổng quan học tập…</p> : <>
      {arenaOpen && arenaFeature}
      <section className="learning-feature learning-feature--study dashboard-study-plan" aria-labelledby="today-plan-title">
        <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)] lg:items-center">
          <div className="space-y-4">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
              <CountryFlag languageId={activeLanguage.id} countryCode={activeLanguage.countryCode} size="xs" />
              {activeLanguage.name} · {activeProfile.level}
              {activeProfile.currentStreak > 0 && <span className="ml-1 text-amber-700 dark:text-amber-300">· {activeProfile.currentStreak} ngày học liên tục</span>}
            </p>
            <h1 id="today-plan-title" className="break-words text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
              Buổi học hôm nay
            </h1>
            <p className="max-w-2xl break-words text-base leading-7 text-slate-700 dark:text-slate-300">
              Một lộ trình ngắn để ôn điều đã học, tiếp nhận tiếng Anh trong ngữ cảnh và tự dùng điều mới.
              {dailyPlan?.totalBudgetMinutes ? ` Khoảng ${dailyPlan.totalBudgetMinutes} phút.` : ' Bắt đầu với bài tiếp theo trong lộ trình.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => navigate(primaryStudyRoute)}
                className="min-h-11 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
              >
                {primaryStudyLabel}
              </button>
              {reviewDue > 0 && (
                <button onClick={() => navigate('/review')} className="min-h-11 rounded-xl px-4 py-3 text-sm font-semibold text-slate-800 underline decoration-slate-400 underline-offset-4 hover:text-emerald-800 dark:text-slate-200 dark:hover:text-emerald-300">
                  Ôn {reviewDue} từ đến hạn trước
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white/80 p-5 sm:p-6 dark:bg-slate-900/70">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Các bước trong buổi học</h2>
            <ol className="mt-4 space-y-1">
              {(Array.isArray(dailyPlan?.planItems) && dailyPlan.planItems.length > 0
                ? dailyPlan.planItems
                : [
                    { id: 'review', title: `Ôn từ đến hạn (${reviewDue} từ)`, durationMinutes: reviewDue ? 5 : 0, type: 'SRS_REVIEW', isCompleted: reviewDue === 0 },
                    { id: 'lesson', title: dailyPlan?.nextLesson?.title || 'Bài học tiếp theo trong lộ trình', durationMinutes: dailyPlan?.nextLesson?.durationMinutes || 15, type: 'ROADMAP_LESSON', isCompleted: false },
                    { id: 'listening', title: 'Nghe và kiểm tra mức độ hiểu', durationMinutes: 5, type: 'LISTENING_LAB', isCompleted: false },
                    { id: 'output', title: 'Tự nói hoặc viết 3 câu với điều vừa học', durationMinutes: 5, type: 'ACTIVE_OUTPUT', isCompleted: false },
                    { id: 'capture', title: 'Thêm 3–5 từ hoặc cụm từ mới vào Kho từ, ưu tiên theo câu', durationMinutes: 2, type: 'VOCAB_CAPTURE', isCompleted: false },
                  ]
              ).filter((item: any) => item.type !== 'ROADMAP_LESSON' || dailyPlan?.nextLesson).map((item: any, index: number) => {
                const stepComplete = item.type === 'SRS_REVIEW' ? reviewDue === 0 : item.isCompleted;
                return (
                  <li key={item.id}>
                    <button
                      disabled={stepComplete}
                      onClick={() => navigate(getDailyPlanItemRoute(item.type))}
                      className="flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left text-sm text-slate-800 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:cursor-default disabled:opacity-70 disabled:hover:bg-transparent dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">{stepComplete ? '✓' : index + 1}</span>
                      <span className="dashboard-plan-step-label min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                        <span className="block font-semibold">{stepComplete && item.type === 'SRS_REVIEW' ? 'Đã ôn hết từ đến hạn' : item.type === 'SRS_REVIEW' ? `Ôn lại từ đã học (${reviewDue} từ)` : item.type === 'ROADMAP_LESSON' ? (dailyPlan?.nextLesson?.title || 'Học bài tiếp theo') : item.type === 'LISTENING_LAB' ? 'Nghe nền tiếng Anh vừa sức' : item.type === 'ACTIVE_OUTPUT' ? 'Tự nói hoặc viết 3 câu với điều vừa học' : item.type === 'VOCAB_CAPTURE' ? 'Thêm 3–5 từ/cụm từ mới vào Kho từ, ưu tiên theo câu' : item.title}</span>
                        {item.durationMinutes > 0 && <span className="block text-xs text-slate-600 dark:text-slate-400">Khoảng {item.durationMinutes} phút</span>}
                      </span>
                      {!stepComplete && <ArrowRight className="size-4 shrink-0 text-slate-500" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 text-sm leading-6 text-slate-700 dark:text-slate-300">
              Sau bài học, thử nói hoặc viết một câu với điều mới trước khi xem gợi ý. Khi nghe lại, chọn nội dung bạn hiểu phần lớn; không cần dừng để tra từng từ.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              <button onClick={() => navigate('/listening?mode=PASSIVE')} className="min-h-11 text-sm font-semibold text-emerald-900 underline decoration-emerald-700 underline-offset-4 hover:text-emerald-700 dark:text-emerald-300">
                Nghe thêm khi rảnh
              </button>
              <button onClick={() => navigate(`/ai-tutor?prompt=${encodeURIComponent(productionPracticePrompt)}`)} className="min-h-11 text-sm font-semibold text-emerald-900 underline decoration-emerald-700 underline-offset-4 hover:text-emerald-700 dark:text-emerald-300">
                Tự nói/viết 3 câu với gia sư AI
              </button>
            </div>
          </div>
        </div>
      </section>

      </>}
      {/* Keep the open arena first; otherwise the study plan leads. */}
      {!arenaOpen && arenaFeature}
      {!loading && <>
      {/* 4 Core Pillars: Mastery Learning Suite Hub */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Grammar Mastery */}
        <div
          onClick={() => navigate('/grammar')}
          className="group relative p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-emerald-400/80 hover:shadow-lg hover:shadow-emerald-500/10 transition-all duration-300 cursor-pointer overflow-hidden"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <BookCheck className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40">
              Mới
            </span>
          </div>
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
            Ngữ Pháp Chuyên Sâu
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
            12 thì ngữ pháp, cấu trúc câu & bài tập tương tác Spaced Repetition.
          </p>
          <div className="mt-3 flex items-center text-xs font-bold text-emerald-600 dark:text-emerald-400 gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Khám phá ngay</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Handwriting Practice Mode in Vocabulary Session */}
        <div
          onClick={() => navigate('/review?mode=handwriting')}
          className="group relative p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-pink-400/80 hover:shadow-lg hover:shadow-pink-500/10 transition-all duration-300 cursor-pointer overflow-hidden"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-pink-500/10 dark:bg-pink-500/20 text-pink-600 dark:text-pink-400 flex items-center justify-center font-bold">
              <PenTool className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 border border-pink-300/40">
              Phương Thức Mới
            </span>
          </div>
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-pink-600 dark:group-hover:text-pink-400 transition-colors">
            Luyện Viết Từ Vựng
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
            Viết từng chữ trong bộ từ vựng với nhận diện hình học vector & nắn nét chuẩn.
          </p>
          <div className="mt-3 flex items-center text-xs font-bold text-pink-600 dark:text-pink-400 gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Luyện viết từ vựng</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>


        {/* UMS Smart Progress & Radar */}
        <div
          onClick={() => navigate('/progress')}
          className="group relative p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 hover:border-slate-400/80 hover:shadow-lg hover:shadow-slate-500/10 transition-all duration-300 cursor-pointer overflow-hidden"
        >
          <div className="flex items-center justify-between mb-3">
            <div className="w-10 h-10 rounded-xl bg-slate-500/10 dark:bg-slate-500/20 text-slate-600 dark:text-slate-400 flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 border border-slate-300/40">
              UMS AI
            </span>
          </div>
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-white group-hover:text-slate-600 dark:group-hover:text-slate-400 transition-colors">
            Chỉ Số Thông Thạo UMS
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
            Radar năng lực 6 chiều, đường cong quên lãng & phân tích trí nhớ FSRS.
          </p>
          <div className="mt-3 flex items-center text-xs font-bold text-slate-600 dark:text-slate-400 gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Xem phân tích</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* Empty State Banner if no words learned yet in this language */}
      {localWords.length === 0 && (
        <GlassCard variant="liquid" className="p-6 sm:p-8 rounded-3xl border-2 border-dashed border-slate-400/40 bg-white/95 dark:bg-slate-900/95 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 flex items-center justify-center mx-auto shadow-sm">
            <CountryFlag languageId={activeLanguage.id} countryCode={activeLanguage.countryCode} size="lg" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Chào mừng bạn đến với không gian học {activeLanguage.name} ({activeLanguage.nativeName})
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto">
              Không gian học này đã sẵn sàng. Hãy bắt đầu ôn tập bộ từ vựng căn bản {activeLanguage.name} Starter để xây dựng phản xạ ngay hôm nay!
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              onClick={() => navigate('/journey')}
              className="btn-glass-primary text-xs sm:text-sm !py-2.5 !px-5 gap-2 shadow-lg shadow-slate-500/25"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              <span>Bắt đầu bài học đầu tiên</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => navigate('/word-bank')}
              className="btn-glass-secondary text-xs sm:text-sm !py-2.5 !px-4"
            >
              Xem kho từ vựng
            </button>
          </div>
        </GlassCard>
      )}

      {/* Memory Rescue Slipping Words Alert Widget */}
      {memoryRescue && memoryRescue.rescueCount > 0 && (
        <MemoryRescueCard
          rescueCount={memoryRescue.rescueCount}
          slippingWords={memoryRescue.slippingWords}
          averageMastery={memoryRescue.averageMastery}
          onStartRescue={() => navigate('/review?type=MEMORY_RESCUE')}
        />
      )}

      {/* Daily Quota Balance & Entitlements Bar */}
      {quotas && (() => {
        const isPro = isProUser(user) || quotas?.isPro || quotas?.tier === 'PRO';
        const effectiveTier = isPro ? 'PRO' : (quotas?.tier || 'FREE');

        return (
          <GlassCard className={`p-4 sm:p-5 shadow-sm space-y-3 rounded-2xl ${
            isPro
              ? 'border border-amber-400/50 dark:border-amber-400/30 bg-white dark:bg-slate-900'
              : 'border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2.5">
                {isPro ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-300 text-slate-950 text-xs font-black shadow-sm">
                    <Crown className="w-3.5 h-3.5 fill-slate-950" />
                    <span>VOCABFLOW PRO VIP</span>
                  </span>
                ) : (
                  <PremiumBadge tier={effectiveTier} />
                )}
                <span className={`text-xs font-semibold ${isPro ? 'text-amber-700 dark:text-amber-300 font-bold' : 'text-slate-600 dark:text-slate-300'}`}>
                  {isPro ? 'Đặc quyền học tập tối đa: Trợ lý AI v5 & Ôn tập không giới hạn' : effectiveTier === 'PLUS' ? 'Gói VocabFlow Plus' : 'Tài khoản Miễn Phí'}
                </span>
              </div>
              {!isPro && effectiveTier === 'FREE' && (
                <button
                  onClick={() => navigate('/upgrade')}
                  className="btn-gold-glowing relative overflow-hidden text-xs font-black flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl cursor-pointer group"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                  <span>Mở khóa toàn bộ tính năng Pro</span>
                  <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <QuotaMeter
                label={t('quota.aiTutor', 'Trợ lý AI Gia sư')}
                feature="AI_TUTOR"
                used={quotas.aiTutor?.used ?? quotas.AI_TUTOR?.used ?? 0}
                limit={isPro ? 200 : (quotas.aiTutor?.limit ?? quotas.AI_TUTOR?.limit ?? 10)}
                remaining={isPro ? Math.max(0, 200 - (quotas.aiTutor?.used ?? quotas.AI_TUTOR?.used ?? 0)) : (quotas.aiTutor?.remaining ?? quotas.AI_TUTOR?.remaining ?? 10)}
                tier={effectiveTier}
                onUpgrade={() => navigate('/subscription')}
              />
              <QuotaMeter
                label={t('quota.textToVocab', 'Trích từ vựng AI')}
                feature="TEXT_TO_VOCAB"
                used={quotas.textToVocab?.used ?? quotas.TEXT_TO_VOCAB?.used ?? 0}
                limit={isPro ? 50 : (quotas.textToVocab?.limit ?? quotas.TEXT_TO_VOCAB?.limit ?? 0)}
                remaining={isPro ? Math.max(0, 50 - (quotas.textToVocab?.used ?? quotas.TEXT_TO_VOCAB?.used ?? 0)) : (quotas.textToVocab?.remaining ?? quotas.TEXT_TO_VOCAB?.remaining ?? 0)}
                tier={effectiveTier}
                onUpgrade={() => navigate('/subscription')}
              />
              <QuotaMeter
                label={t('quota.storyGen', 'Tạo truyện từ vựng AI')}
                feature="STORY_GEN"
                used={quotas.storyGen?.used ?? quotas.AI_STORY?.used ?? 0}
                limit={isPro ? 20 : (quotas.storyGen?.limit ?? quotas.AI_STORY?.limit ?? 0)}
                remaining={isPro ? Math.max(0, 20 - (quotas.storyGen?.used ?? quotas.AI_STORY?.used ?? 0)) : (quotas.storyGen?.remaining ?? quotas.AI_STORY?.remaining ?? 0)}
                tier={effectiveTier}
                onUpgrade={() => navigate('/subscription')}
              />
            </div>
          </GlassCard>
        );
      })()}

      {/* 2. Key Metrics Row — Synchronized Card System */}
      <section className="dashboard-metrics" aria-labelledby="dashboard-metrics-title">
      <h2 id="dashboard-metrics-title" className="dashboard-section-title">Tiến độ học tập</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Daily Goal Card */}
        <div className="rounded-2xl border border-violet-200/80 dark:border-violet-900/70 bg-violet-50 dark:bg-slate-900/90 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {t('dashboard.dailyGoal', 'Mục tiêu ngày')}
              </span>
              <div className="dashboard-metric-icon p-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
                {completedToday}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400 font-bold">/ {dailyGoal} từ</span>
            </div>
          </div>
          <div className="mt-3">
            <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-700/60 overflow-hidden">
              <div
                className="h-full bg-emerald-800 rounded-full transition-colors duration-200"
                style={{ width: `${goalPercent}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-600 dark:text-slate-400 mt-1.5 block font-bold">{goalPercent}% hoàn thành</span>
          </div>
        </div>

        {/* 2. Streak Card */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                {t('dashboard.streak', 'Chuỗi liên tiếp')}
              </span>
              <div className="dashboard-metric-icon p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400">
                <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight mt-1">
              {currentStreak} <span className="text-base sm:text-lg font-bold text-amber-700 dark:text-amber-400">ngày</span>
            </p>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 font-medium">
            Kỷ lục cao nhất: <strong className="font-bold text-slate-700 dark:text-slate-200">{longestStreak} ngày</strong>
          </p>
        </div>

        {/* 3. Total Mastered */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                {t('dashboard.totalWords', 'Từ đã thành thạo')}
              </span>
              <div className="dashboard-metric-icon p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <Award className="w-4 h-4" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight mt-1">
              {data?.masteredCount || 0} <span className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">từ</span>
            </p>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 font-medium">
            Độ bền trí nhớ SRS &gt; 85%
          </p>
        </div>

        {/* 4. Learning Level & XP */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/90 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                {t('dashboard.level', 'Cấp độ & XP')}
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60">
                CEFR {data?.profile?.englishLevel || 'B1'}
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight mt-1">
              Lvl {user?.xp?.currentLevel || 1}
            </p>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 font-medium">
            <strong className="font-bold text-slate-700 dark:text-slate-200">{user?.xp?.totalXP || 0} XP</strong> tích lũy
          </p>
        </div>
      </div>
      </section>
      <div className="dashboard-activity-journey">
      <ActivityHeatmap
        days={studyActivity ?? []}
        unavailable={studyActivity === null && !studyActivityLoading}
        loading={studyActivityLoading}
        currentStreak={currentStreak}
        longestStreak={longestStreak}
        showStudySummary
        onYearChange={(year) => {
          api.get(`/dashboard/heatmap?year=${year}`).then(({ data: response }) => {
            const days = response?.data ?? response;
            if (Array.isArray(days)) setStudyActivity(days);
          }).catch(() => setStudyActivity(null));
        }}
        onReload={() => {
          api.get(`/dashboard/heatmap?year=${new Date().getUTCFullYear()}`).then(({ data: response }) => {
            const days = response?.data ?? response;
            if (Array.isArray(days)) setStudyActivity(days);
          }).catch(() => setStudyActivity(null));
        }}
      />

      {/* 2.5. MY LEARNING JOURNEY */}
      <div className="space-y-5 dashboard-journey-panel">
        <div className="dashboard-journey-card grid grid-cols-1 gap-4 sm:gap-5 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Compass className="w-3.5 h-3.5" />
                <span>Lộ trình học • {activeLanguage.name}</span>
              </span>
              <span className="shrink-0 text-xs font-bold text-slate-500">
                Mục tiêu: {roadmap?.targetLevel || 'A2'}
              </span>
            </div>

            <h2 className="break-words text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug [overflow-wrap:anywhere]">
              {roadmap?.title || 'Lộ trình Giao tiếp Phản xạ Đời thực (A2)'}
            </h2>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
              Luyện phản xạ qua tình huống đời thường, kết hợp từ vựng, nghe hiểu và hội thoại vừa sức.
            </p>

            {/* Journey Progress Bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs font-extrabold">
                <span className="text-slate-500 dark:text-slate-400">{roadmapProgress === null ? 'Chưa có tiến độ' : 'Tiến độ lộ trình'}</span>
                <span className="text-emerald-800 dark:text-emerald-300">
                  {roadmapProgress === null ? '—' : `${roadmapProgress}%`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-700 rounded-full transition-all duration-300"
                  style={{
                    width: `${roadmapProgress ?? 0}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>

          <div className="dashboard-journey-actions pt-2 flex flex-row flex-wrap items-center justify-start gap-3">
            <button
              onClick={() => navigate('/journey')}
              className="min-h-11 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-colors flex items-center gap-2 cursor-pointer"
            >
              <span>Xem lộ trình</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => navigate('/listening')}
              className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-300" />
              <span>Luyện nghe</span>
            </button>
          </div>
        </div>

      </div>
      </div>

      {/* 3. Visual Statistical Charts Section (User Requested Charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Weekly Retention & Review Activity Chart (Violet / Indigo Accent) */}
        <GlassCard
          variant="liquid"
          className="lg:col-span-2 p-5 md:p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <span>Biểu Đồ Hoạt Động Ôn Tập & Đường Cong Ghi Nhớ 7 Ngày</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Số từ vựng đã ôn tập qua Spaced Repetition và tỷ lệ duy trì trí nhớ hàng ngày.
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-800"></span>
                <span>Từ đã ôn</span>
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                <span>Tỷ lệ trả lời đúng</span>
              </span>
            </div>
          </div>

          {/* SVG Visual Bar & Trend Chart */}
          <div className="h-44 w-full flex items-end justify-between gap-2 sm:gap-4 pt-4 px-2 border-b border-slate-100 dark:border-slate-800">
            {weeklyData.length > 0 ? weeklyData.map((item, idx) => {
              const heightPct = item.reviews > 0 ? Math.max(6, Math.round((item.reviews / maxWeeklyReviews) * 100)) : 0;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                  <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 opacity-0 group-hover:opacity-100 transition">
                    {item.reviews} lượt
                  </div>
                  <div className="w-full max-w-[32px] bg-slate-100 dark:bg-slate-800 rounded-t-xl overflow-hidden relative flex items-end h-32">
                    <div
                      className="w-full bg-emerald-600 group-hover:bg-emerald-700 transition-colors duration-200 rounded-t-xl"
                      style={{ height: `${heightPct}%` }}
                    ></div>
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">{item.day}</span>
                </div>
              );
            }) : <p className="self-center text-sm text-slate-500 dark:text-slate-400">Chưa có dữ liệu hoạt động tuần này.</p>}
          </div>

          {/* Chart Footnote Insights */}
          <div className="grid grid-cols-3 gap-3 pt-4 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50">
              <span className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400">Lượt ôn tập tuần này</span>
              <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {weeklyData.length > 0 ? weeklyReviewCount : '—'}
              </p>
            </div>
            <div className="p-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-400/30">
              <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300">Trả lời đúng trung bình</span>
              <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">{weeklyAccuracy === null ? '—' : `${weeklyAccuracy}%`}</p>
            </div>
            <div className="p-2 rounded-xl bg-slate-50/80 dark:bg-slate-950/40 border border-slate-400/30">
              <span className="text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400">Ngày có ôn tập</span>
              <p className="text-base font-extrabold text-slate-700 dark:text-slate-300 mt-0.5">{weeklyData.length > 0 ? `${weeklyReviewDays}/7` : '—'}</p>
            </div>
          </div>
        </GlassCard>

        {/* CEFR Level Mastery Distribution Chart (Purple / Magenta Accent) */}
        <GlassCard
          variant="liquid"
          className="p-5 md:p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-800 dark:text-emerald-300" />
                <span>Phân Bổ Từ Vựng CEFR</span>
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                Chuẩn Quốc Tế
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-4">
              Tiến độ tích lũy và tỷ lệ thành thạo từ vựng theo từng bậc khung tham chiếu châu Âu.
            </p>

            <div className="space-y-3">
              {cefrStats.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400" role="status">Chưa tải được thống kê cấp độ từ vựng.</p>}
              {cefrStats.map((item) => (
                <div key={item.level} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300 font-bold">
                      Cấp độ {item.level} ({item.count} từ)
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">{item.percent}% thành thạo</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-700/60 overflow-hidden">
                    <div
                      className={`h-full ${item.color} rounded-full transition-colors duration-200`}
                      style={{ width: `${item.percent}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 mt-4">
            <button
              onClick={() => navigate('/vocabulary')}
              className="w-full min-h-11 py-2.5 rounded-xl bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-slate-700 transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Xem danh sách từ theo cấp độ</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </GlassCard>
      </div>

      {/* 4. Actionable Modules: Today's Plan Checklist & Weak Words Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's Learning Plan Checklist */}
        <GlassCard
          variant="liquid"
          className="lg:col-span-2 p-5 md:p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/95 shadow-sm"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 leading-snug">
              <CalendarCheck className="w-4 h-4 text-slate-500" />
              <span>{t('dashboard.todayPlan', 'Kế hoạch học tập hôm nay')}</span>
            </h2>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {goalPercent}% hoàn thành
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 ${completedToday >= 10 ? 'text-emerald-500' : 'text-slate-400 dark:text-slate-500'
                    }`}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Luyện Flashcard 10 từ vựng mục tiêu mới
                </span>
              </div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">{Math.min(completedToday, 10)}/10</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 ${reviewDue === 0 ? 'text-emerald-500' : 'text-slate-400 dark:text-slate-500'
                    }`}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Hoàn thành phiên ôn tập ngắt quãng (SRS Review)
                </span>
              </div>
              <span className="text-slate-600 dark:text-slate-400 font-medium">{reviewDue} còn nợ</span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Duy trì chuỗi học liên tiếp (Streak)
                </span>
              </div>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">Hoàn thành</span>
            </div>
          </div>
        </GlassCard>

        {/* Memory Rescue & Weak Words Alert (Ruby / Rose Accent) */}
        <GlassCard
          variant="liquid"
          className="p-5 md:p-6 bg-rose-50 dark:bg-rose-950/30 border border-rose-400/40 dark:border-rose-500/35 shadow-md flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 text-sm font-semibold mb-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>Memory Rescue</span>
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
              Cứu Từ Vựng Có Nguy Cơ Quên
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              Dự đoán xác suất ghi nhớ đang dưới 60%. Cần kích hoạt 1 lần phản xạ để đưa từ trở lại vùng an toàn.
            </p>

            <div className="mt-3 space-y-1.5">
              {memoryRescue?.words && memoryRescue.words.length > 0 ? (
                memoryRescue.words.slice(0, 3).map((w: any, idx: number) => (
                  <div
                    key={w.id || idx}
                    className="flex items-center justify-between p-2 rounded-xl bg-rose-500/10 dark:bg-rose-500/20 border border-rose-500/20 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{w.word}</span>
                      <span className="text-[10px] text-slate-600 dark:text-slate-400 block">{w.meaning || 'Nguy cơ quên'}</span>
                    </div>
                    <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">
                      {w.masteryScore !== undefined ? `${Math.round(w.masteryScore)}% nhớ` : `${w.slipRisk || 45}% rủi ro`}
                    </span>
                  </div>
                ))
              ) : (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Trí nhớ đang ở vùng an toàn! Không có từ nào có nguy cơ quên cao.</span>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => navigate('/review?mode=rescue')}
            className="btn-glass-danger w-full mt-4 !py-2.5 text-xs gap-2"
          >
            <Sparkles className="w-3.5 h-3.5 fill-white" />
            <span>
              {memoryRescue?.words && memoryRescue.words.length > 0
                ? `Cứu ${Math.min(3, memoryRescue.words.length)} từ vựng này ngay`
                : 'Ôn tập củng cố trí nhớ'}
            </span>
          </button>
        </GlassCard>
      </div>

      {/* 5. Vocabulary Health & Flexible Journey Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <GlassCard variant="liquid" className="p-4 sm:p-5 bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">Độ Bền Trí Nhớ (Retention)</span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">Tốt</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">84%</p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: '84%' }} />
          </div>
        </GlassCard>

        <GlassCard variant="liquid" className="p-4 sm:p-5 bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">Tính Đều Đặn (Consistency)</span>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Rất Cao</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">91%</p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-slate-500 rounded-full" style={{ width: '91%' }} />
          </div>
        </GlassCard>

        <GlassCard variant="liquid" className="p-4 sm:p-5 bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-400">Tốc Độ Phản Xạ (Recall)</span>
            <span className="text-xs font-bold text-amber-700 dark:text-amber-400">Ổn Định</span>
          </div>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">78%</p>
          <div className="mt-2 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-amber-500 rounded-full" style={{ width: '78%' }} />
          </div>
        </GlassCard>
      </div>

      {/* Flexible Journey Reassurance */}
      <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-semibold">
            Hành trình học tập linh hoạt: Dù bạn có bận một ngày, trí nhớ vẫn được bảo tồn và tối ưu tự động khi quay lại.
          </span>
        </div>
        <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 bg-white/50 dark:bg-slate-900/50 px-2 py-0.5 rounded-md">
          Zero-Pressure Learning
        </span>
      </div>
      </>}
    </div>
  );
};
