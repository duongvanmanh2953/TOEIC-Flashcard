import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useLearningContext } from '../contexts/LearningContext';
import { CountryFlag } from '../components/language/CountryFlag';
import { ModalPortal } from '../components/common/ModalPortal';
import {
  MULTILINGUAL_CURRICULA,
  AI_ROADMAP_RECOMMENDATIONS,
  getCurriculumQuestions,
  matchesCurriculumAnswer,
  playCorrectSound,
  RoadmapRecommendation,
} from '@vocabflow/shared';
import {
  Compass,
  Award,
  Lock,
  CheckCircle2,
  Play,
  RotateCcw,
  AlertCircle,
  ChevronRight,
  Target,
  ArrowRight,
  Sliders,
  X,
  Crown,
  Star,
  Check,
  ChevronLeft,
  GraduationCap,
  Zap,
  TrendingUp,
} from 'lucide-react';

const LANGUAGE_LEVEL_DEFAULTS: Record<string, { current: string; target: string }> = {
  en: { current: 'A1', target: 'A2' }, zh: { current: 'HSK 1', target: 'HSK 2' },
  ja: { current: 'N5', target: 'N4' }, ko: { current: 'TOPIK 1', target: 'TOPIK 2' },
  de: { current: 'A1', target: 'A2' }, fr: { current: 'A1', target: 'A2' },
  es: { current: 'A1', target: 'A2' }, th: { current: 'A1', target: 'A2' }, vi: { current: 'A1', target: 'A2' },
};

export interface LessonNode {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
  skills: string[];
  prerequisites: string[];
  objective: string;
  activities: any[];
}

export interface Chapter {
  id: string;
  title: string;
  description: string;
  biome: string;
  themeColor: string;
  checkpointId: string;
  lessons: LessonNode[];
}

export interface Stage {
  id: string;
  level: string;
  title: string;
  description: string;
  order: number;
  chapters: Chapter[];
}

export const LearningJourneyPage: React.FC = () => {
  const { user } = useAuth();
  const { activeLanguage } = useLearningContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Helper to construct a rich initial baseline roadmap
  const buildInitialBaselineRoadmap = (langId: string) => {
    const stages = (MULTILINGUAL_CURRICULA[langId] || []) as Stage[];
    let totalNodes = 0;
    stages.forEach((st) => {
      st.chapters.forEach((ch) => {
        totalNodes += ch.lessons.length;
      });
    });

    const defaultFirstId = stages[0]?.chapters[0]?.lessons[0]?.id || '';

    return {
      id: `baseline-${langId}`,
      languageId: langId,
      title: `Lộ Trình Chuẩn Hóa ${activeLanguage?.name || 'Ngôn Ngữ'} (Hệ Thống Đề Xuất)`,
      targetLevel: LANGUAGE_LEVEL_DEFAULTS[langId]?.target || 'A2',
      version: 1,
      status: 'ACTIVE',
      totalNodes,
      completedNodes: 0,
      masteredNodes: 0,
      currentStageIndex: 0,
      currentChapterIndex: 0,
      currentNodeId: defaultFirstId,
      stagesJson: stages,
      progressList: defaultFirstId ? [
        {
          nodeId: defaultFirstId,
          status: 'AVAILABLE',
          score: 0,
          attemptCount: 0,
        },
      ] : [],
      isBaseline: true,
    };
  };

  const [roadmap, setRoadmap] = useState<any>(() => buildInitialBaselineRoadmap(activeLanguage.id));
  const [profile, setProfile] = useState<any>({
    languageId: activeLanguage.id,
    currentEstimatedLevel: LANGUAGE_LEVEL_DEFAULTS[activeLanguage.id]?.current || 'A1',
    targetLevel: LANGUAGE_LEVEL_DEFAULTS[activeLanguage.id]?.target || 'A2',
    learningGoal: 'COMMUNICATION',
    dailyStudyMinutes: 20,
    strengths: ['Từ vựng nền tảng', 'Khả năng ghi nhớ từ khóa'],
    weaknesses: ['Phản xạ nghe hội thoại', 'Cụm từ ứng dụng thực tế'],
  });
  const [recommendations, setRecommendations] = useState<RoadmapRecommendation[]>(
    () => (AI_ROADMAP_RECOMMENDATIONS[activeLanguage.id] || AI_ROADMAP_RECOMMENDATIONS['en'] || [])
  );
  const [loading, setLoading] = useState(false);
  const [applyingPreset, setApplyingPreset] = useState(false);
  const [selectedNode, setSelectedNode] = useState<LessonNode | null>(null);
  const [selectedNodeProgress, setSelectedNodeProgress] = useState<any>(null);

  // Lesson Player Modal state
  const [activeLessonSession, setActiveLessonSession] = useState<LessonNode | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [lessonAttempt, setLessonAttempt] = useState<{ id: string; startedAt: number } | null>(null);
  const [lessonError, setLessonError] = useState('');
  const [lessonOutcome, setLessonOutcome] = useState<{ score: number; isPassed: boolean } | null>(null);
  const [sessionCompleted, setSessionCompleted] = useState<boolean>(false);
  const [submittingProgress, setSubmittingProgress] = useState<boolean>(false);

  // Profile customization modal
  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [targetLevel, setTargetLevel] = useState<string>(LANGUAGE_LEVEL_DEFAULTS[activeLanguage.id]?.target || 'A2');
  const [learningGoal, setLearningGoal] = useState<string>('COMMUNICATION');
  const [dailyMinutes, setDailyMinutes] = useState<number>(20);

  const getLevelsForLanguage = (langId: string) => {
    switch (langId) {
      case 'ja':
        return [
          { val: 'N5', label: 'JLPT N5 (Sơ cấp nhập môn)', cefr: 'A1' },
          { val: 'N4', label: 'JLPT N4 (Sơ cấp nâng cao)', cefr: 'A2' },
          { val: 'N3', label: 'JLPT N3 (Trung cấp phản xạ)', cefr: 'B1' },
          { val: 'N2', label: 'JLPT N2 (Thương mại & Làm việc)', cefr: 'B2' },
        ];
      case 'ko':
        return [
          { val: 'TOPIK 1', label: 'TOPIK I - Cấp 1 (Nhập môn)', cefr: 'A1' },
          { val: 'TOPIK 2', label: 'TOPIK I - Cấp 2 (Sơ cấp vững)', cefr: 'A2' },
          { val: 'TOPIK 3', label: 'TOPIK II - Cấp 3 (Trung cấp)', cefr: 'B1' },
          { val: 'TOPIK 4', label: 'TOPIK II - Cấp 4 (Công sở)', cefr: 'B2' },
        ];
      case 'zh':
        return [
          { val: 'HSK 1', label: 'HSK 1 (150 từ cơ bản)', cefr: 'A1' },
          { val: 'HSK 2', label: 'HSK 2 (300 từ giao tiếp)', cefr: 'A2' },
          { val: 'HSK 3', label: 'HSK 3 (600 từ nâng cao)', cefr: 'B1' },
          { val: 'HSK 4', label: 'HSK 4 (1200 từ thành thạo)', cefr: 'B2' },
        ];
      default:
        return [
          { val: 'A1', label: 'A1 Beginner (Khởi đầu)', cefr: 'A1' },
          { val: 'A2', label: 'A2 Elementary (Nền tảng vững)', cefr: 'A2' },
          { val: 'B1', label: 'B1 Intermediate (Giao tiếp độc lập)', cefr: 'B1' },
          { val: 'B2', label: 'B2 Upper-Intermediate (Công sở & Chuyên môn)', cefr: 'B2' },
          { val: 'C1', label: 'C1 Advanced (Thành thạo tự nhiên)', cefr: 'C1' },
          { val: 'C2', label: 'C2 Proficiency (Làm chủ ngôn ngữ)', cefr: 'C2' },
        ];
    }
  };

  const goalOptions = [
    {
      id: 'COMMUNICATION',
      title: 'Giao tiếp đời thực',
      desc: 'Phản xạ đàm thoại, sinh hoạt hàng ngày & du lịch',
      icon: Zap,
    },
    {
      id: 'CAREER',
      title: 'Công sở & Sự nghiệp',
      desc: 'Viết email, báo cáo, họp hành & thuyết trình chuyên nghiệp',
      icon: TrendingUp,
    },
    {
      id: 'EXAM',
      title: 'Luyện thi chứng chỉ',
      desc: 'Chiến thuật làm đề TOEIC, JLPT, HSK, TOPIK điểm cao',
      icon: GraduationCap,
    },
    {
      id: 'TRAVEL',
      title: 'Du lịch & Định cư',
      desc: 'Giao tiếp tại sân bay, khách sạn, nhà hàng & văn hóa bản địa',
      icon: Compass,
    },
  ];

  const fetchJourneyData = async () => {
    try {
      const [roadmapRes, profileRes, recRes]: any = await Promise.all([
        api.get('/learning-journey/roadmap', { params: { languageId: activeLanguage.id } }).catch(() => null),
        api.get('/learning-journey/profile', { params: { languageId: activeLanguage.id } }).catch(() => null),
        api.get('/learning-journey/recommendations', { params: { languageId: activeLanguage.id } }).catch(() => ({ data: [] })),
      ]);

      const rData = roadmapRes?.data || roadmapRes;
      const pData = profileRes?.data || profileRes;
      const recData = recRes?.data || recRes || [];

      if (rData && rData.stagesJson) {
        setRoadmap(rData);
      } else {
        // Fallback to baseline roadmap
        setRoadmap(buildInitialBaselineRoadmap(activeLanguage.id));
      }

      if (pData) {
        setProfile(pData);
        setTargetLevel(pData.targetLevel || LANGUAGE_LEVEL_DEFAULTS[activeLanguage.id]?.target || 'A2');
        setLearningGoal(pData.learningGoal || 'COMMUNICATION');
        setDailyMinutes(pData.dailyStudyMinutes || 20);
        setCustomTitle(rData?.title || '');
      }

      if (Array.isArray(recData) && recData.length > 0) {
        setRecommendations(recData);
      } else {
        setRecommendations(AI_ROADMAP_RECOMMENDATIONS[activeLanguage.id] || []);
      }

      // Auto select current node
      const queryNodeId = searchParams.get('nodeId');
      const targetId = queryNodeId || rData?.currentNodeId;
      const targetStages = (rData?.stagesJson || roadmap?.stagesJson || []) as Stage[];

      for (const st of targetStages) {
        for (const ch of st.chapters) {
          for (const les of ch.lessons) {
            if (les.id === targetId || (!selectedNode && les.id === (rData?.currentNodeId || targetStages[0]?.chapters[0]?.lessons[0]?.id))) {
              setSelectedNode(les);
              const prog = (rData?.progressList || roadmap?.progressList || []).find((p: any) => p.nodeId === les.id);
              setSelectedNodeProgress(prog);
              break;
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to load roadmap data', err);
    }
  };

  useEffect(() => {
    fetchJourneyData();
  }, [activeLanguage.id]);

  const handleSelectNode = (node: LessonNode, chapter: Chapter) => {
    setSelectedNode(node);
    const prog = (roadmap?.progressList || []).find((p: any) => p.nodeId === node.id);
    setSelectedNodeProgress(prog);
  };

  const handleStartLesson = (node: LessonNode) => {
    setActiveLessonSession(node);
    setCurrentStep(0);
    setUserAnswers({});
    setLessonAttempt({ id: crypto.randomUUID(), startedAt: Date.now() });
    setLessonOutcome(null);
    setLessonError('');
    setSessionCompleted(false);
  };

  const currentActivity = activeLessonSession?.activities[currentStep];
  const activityQuestions = currentActivity ? getCurriculumQuestions(currentActivity, currentStep) : [];
  const currentAnswered = activityQuestions.every((question) => Boolean(userAnswers[question.key]?.trim()));
  const lastActivity = currentStep === (activeLessonSession?.activities.length ?? 0) - 1;

  const handleFinishLesson = async () => {
    if (!activeLessonSession || !lessonAttempt || submittingProgress) return;
    setSubmittingProgress(true);
    setLessonError('');
    try {
      if (roadmap?.id && !roadmap.isBaseline) {
        const response: any = await api.post(`/learning-journey/lesson/${roadmap.id}/submit`, {
          nodeId: activeLessonSession.id,
          timeSpentSeconds: Math.round((Date.now() - lessonAttempt.startedAt) / 1000),
          activitiesResult: {
            stepsCompleted: activeLessonSession.activities.length,
            userAnswers,
            attemptId: lessonAttempt.id,
          },
        });
        setLessonOutcome(response?.data || response);
        await fetchJourneyData();
      } else {
        const questions = activeLessonSession.activities.flatMap(getCurriculumQuestions);
        const correct = questions.filter(({ key, answer }) => matchesCurriculumAnswer(userAnswers[key], answer)).length;
        const score = questions.length ? Math.round(100 * correct / questions.length) : 0;
        setLessonOutcome({ score, isPassed: !questions.length || score >= 80 });
      }
      setSessionCompleted(true);
    } catch (err: any) {
      setLessonError(err?.message || 'Chưa lưu được bài học. Bạn có thể thử lại.');
    } finally {
      setSubmittingProgress(false);
    }
  };

  const handleApplyPreset = async (preset: RoadmapRecommendation) => {
    setApplyingPreset(true);
    try {
      await api.post('/learning-journey/apply-preset', {
        languageId: activeLanguage.id,
        presetId: preset.id,
        customTitle: preset.title,
        targetLevel: preset.targetLevel,
        learningGoal: preset.learningGoal,
        dailyStudyMinutes: preset.dailyStudyMinutes,
      });
      playCorrectSound();
      await fetchJourneyData();
    } catch (err) {
      console.error('Failed to apply roadmap preset', err);
    } finally {
      setApplyingPreset(false);
    }
  };

  const handleSaveCustomRoadmap = async () => {
    setApplyingPreset(true);
    try {
      await api.post('/learning-journey/apply-preset', {
        languageId: activeLanguage.id,
        customTitle: customTitle.trim() || undefined,
        targetLevel,
        learningGoal,
        dailyStudyMinutes: dailyMinutes,
      });
      setShowConfigModal(false);
      playCorrectSound();
      await fetchJourneyData();
    } catch (err) {
      console.error('Error saving custom roadmap', err);
      setShowConfigModal(false);
    } finally {
      setApplyingPreset(false);
    }
  };

  const stages: Stage[] = roadmap?.stagesJson || [];
  const availableStageLevels = Array.from(new Set(stages.map((stage) => stage.level)));
  const targetLevelCovered = availableStageLevels.some((level) =>
    level.toLowerCase() === (profile?.targetLevel || targetLevel).toLowerCase()
    || (activeLanguage.id === 'ko' && level === 'TOPIK I' && (profile?.targetLevel || targetLevel) === 'TOPIK 2')
  );
  const progressList = roadmap?.progressList || [];
  const progressMap = new Map<string, any>(progressList.map((p: any) => [p.nodeId, p]));

  const completedCount = roadmap?.completedNodes || 0;
  const totalCount = Math.max(1, roadmap?.totalNodes || 1);
  const overallProgressPct = Math.min(100, Math.round((completedCount / totalCount) * 100));

  // Prefer the lesson requested by the daily plan, then fall back to the next actionable lesson.
  let firstAvailableNode: { node: LessonNode; chapter: Chapter } | null = null;
  const preferredNodeId = searchParams.get('nodeId') || roadmap?.currentNodeId;
  const canStartLesson = (nodeId: string) => {
    const progress = progressMap.get(nodeId);
    return !progress || ['AVAILABLE', 'IN_PROGRESS', 'RETAKE_REQUIRED', 'REVIEW_NEEDED'].includes(progress.status);
  };
  if (preferredNodeId) {
    for (const stage of stages) {
      for (const chapter of stage.chapters) {
        const lesson = chapter.lessons.find((item) => item.id === preferredNodeId);
        if (lesson && canStartLesson(lesson.id)) {
          firstAvailableNode = { node: lesson, chapter };
          break;
        }
      }
      if (firstAvailableNode) break;
    }
  }
  if (!firstAvailableNode) {
    for (const stage of stages) {
      for (const chapter of stage.chapters) {
        const lesson = chapter.lessons.find((item) => canStartLesson(item.id));
        if (lesson) {
          firstAvailableNode = { node: lesson, chapter };
          break;
        }
      }
      if (firstAvailableNode) break;
    }
  }

  return (
    <div className="w-full space-y-4 sm:space-y-6 animate-fade-in pb-6 sm:pb-8">
      <header className="relative isolate overflow-hidden rounded-3xl border border-emerald-900/10 bg-gradient-to-br from-white via-emerald-50/70 to-teal-100/70 p-5 shadow-sm dark:border-emerald-100/10 dark:from-slate-900 dark:via-emerald-950/50 dark:to-slate-900 sm:p-7 lg:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-20 h-56 w-56 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="relative flex min-w-0 flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-800/10 bg-white/80 px-3 py-1.5 text-xs font-bold text-emerald-950 shadow-sm dark:border-emerald-100/10 dark:bg-slate-950/50 dark:text-emerald-100">
                <CountryFlag languageId={activeLanguage.id} size="xs" />
                {activeLanguage.name}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-3 py-1.5 text-xs font-bold text-white dark:bg-emerald-300 dark:text-emerald-950">
                <Target className="h-3.5 w-3.5" />
                Mốc hiện tại · {profile?.currentEstimatedLevel || 'chưa xác định'}
              </span>
            </div>
            <h1 className="break-words text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-3xl lg:text-4xl [overflow-wrap:anywhere]">Lộ trình học {activeLanguage.name}</h1>
            <p className="max-w-2xl break-words text-sm leading-6 text-slate-700 dark:text-slate-300 sm:text-base sm:leading-7">
              Học từng bài theo thứ tự. Mỗi bài cho biết mục tiêu, thời lượng và phần luyện tập trước khi bạn bắt đầu.
            </p>
            {availableStageLevels.length > 0 && <div className="flex flex-wrap items-center gap-2 pt-1"><span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Các mốc có bài:</span>{availableStageLevels.map((level) => <span key={level} className="rounded-lg border border-slate-200 bg-white/75 px-2.5 py-1 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-200">{level}</span>)}</div>}
            {availableStageLevels.length > 0 && !targetLevelCovered && <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">Mục tiêu {profile?.targetLevel || targetLevel} chưa có bài riêng trong dữ liệu hiện tại; trang chỉ hiển thị các mốc đã có.</p>}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-white/80 bg-white/75 p-3 shadow-sm backdrop-blur-sm dark:border-slate-700/80 dark:bg-slate-950/40 sm:flex-nowrap sm:gap-4 sm:p-4 lg:w-[21rem] lg:shrink-0">
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-sm text-slate-700 dark:text-slate-300"><span>Đã hoàn thành</span><strong>{completedCount}/{totalCount}</strong></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label="Tiến độ lộ trình" aria-valuemin={0} aria-valuemax={100} aria-valuenow={overallProgressPct}>
                <div className="h-full rounded-full bg-emerald-700 transition-[width]" style={{ width: `${overallProgressPct}%` }} />
              </div>
            </div>
            <button onClick={() => setShowConfigModal(true)} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800">
              Mục tiêu
            </button>
          </div>
        </div>
      </header>

      <section className="rounded-2xl bg-emerald-950 px-5 py-6 text-white sm:px-7" aria-labelledby="next-lesson-title">
        {firstAvailableNode ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.65fr)] lg:items-center">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-emerald-200">Bài tiếp theo · {firstAvailableNode.node.durationMinutes} phút</p>
              <h2 id="next-lesson-title" className="break-words text-2xl font-bold tracking-tight sm:text-3xl [overflow-wrap:anywhere]">{firstAvailableNode.node.title}</h2>
              <p className="max-w-2xl break-words text-base leading-7 text-emerald-50 [overflow-wrap:anywhere]">{firstAvailableNode.node.objective}</p>
              <p className="break-words text-sm text-emerald-200 [overflow-wrap:anywhere]">{firstAvailableNode.chapter.title} · {firstAvailableNode.node.skills.join(' · ')}</p>
              <button onClick={() => handleStartLesson(firstAvailableNode!.node)} className="mt-2 min-h-12 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-950 transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-emerald-950">
                Bắt đầu bài học
              </button>
            </div>
            <div className="border-t border-emerald-800 pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <h3 className="text-sm font-bold text-white">Bạn sẽ làm</h3>
              <ol className="mt-3 space-y-2">
                {firstAvailableNode.node.activities.slice(0, 5).map((activity: any, index: number) => (
                  <li key={`${activity.title}-${index}`} className="flex gap-3 text-sm leading-6 text-emerald-100"><span className="font-semibold text-emerald-300">{index + 1}.</span><span>{activity.title}</span></li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-6 text-emerald-200">
                Thử tự nhớ và làm trước khi xem lời giải. {roadmap?.isBaseline ? 'Đây là bản xem thử; kết quả chỉ hiển thị trong phiên này.' : 'Kết quả sẽ cập nhật tiến độ sau khi hoàn tất.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 id="next-lesson-title" className="text-xl font-bold">Chưa có bài học khả dụng</h2>
            <p className="text-sm leading-6 text-emerald-100">Chọn mục tiêu khác hoặc quay lại sau khi đã có dữ liệu lộ trình riêng cho ngôn ngữ này.</p>
            <button onClick={() => setShowConfigModal(true)} className="min-h-11 rounded-lg bg-white px-4 text-sm font-bold text-emerald-950">Chọn mục tiêu học</button>
          </div>
        )}
      </section>

      {stages.length === 0 && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100" role="status">
          Không có dữ liệu lộ trình cho {activeLanguage.name} trong không gian này. Nội dung của ngôn ngữ khác sẽ không được dùng thay thế.
        </p>
      )}

      {recommendations.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <summary className="min-h-12 cursor-pointer px-4 py-3 text-sm font-semibold text-slate-800 marker:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:text-slate-100">
            Đổi mục tiêu hoặc chọn lộ trình khác
          </summary>
          <div className="space-y-4 px-4 pb-5">
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-300">Các lựa chọn dưới đây là lộ trình mẫu. Thời gian thực tế phụ thuộc vào mức hiện tại và thời lượng học của bạn.</p>
            <div className="grid gap-3 md:grid-cols-2">
              {recommendations.map((rec) => {
                const isCurrentActive = roadmap?.title?.toLowerCase().includes(rec.title.toLowerCase()) || (profile?.learningGoal === rec.learningGoal && profile?.targetLevel === rec.targetLevel);
                return (
                  <article key={rec.id} className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                    <div>
                      <h3 className="text-base font-bold text-slate-950 dark:text-white">{rec.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">{rec.description}</p>
                      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{rec.dailyStudyMinutes} phút/ngày · {rec.highlightSkills?.join(' · ')}</p>
                    </div>
                    <button onClick={() => handleApplyPreset(rec)} disabled={applyingPreset || isCurrentActive} className="min-h-11 self-start rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-default disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 dark:border-slate-600 dark:text-slate-100 dark:hover:bg-slate-800">
                      {applyingPreset ? 'Đang cập nhật…' : isCurrentActive ? 'Đang theo lộ trình này' : 'Chọn lộ trình'}
                    </button>
                  </article>
                );
              })}
            </div>
            <button onClick={() => setShowConfigModal(true)} className="min-h-11 rounded-lg px-4 text-sm font-semibold text-emerald-900 underline underline-offset-4 hover:text-emerald-700 dark:text-emerald-300">Tự đặt mục tiêu và thời lượng</button>
          </div>
        </details>
      )}

      {/* Curriculum map for browsing later lessons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: The Interactive Adventure Map (8 cols on desktop) */}
        <div className="lg:col-span-8 space-y-8">
          {stages.map((stage, stageIdx) => (
            <div key={stage.id} className="space-y-6">
              {/* Stage Banner */}
              <div className="flex min-w-0 items-start justify-between gap-3 rounded-2xl bg-slate-900 p-4 text-white shadow-md relative overflow-hidden sm:p-5">
                <div className="min-w-0 space-y-1 relative z-10">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#2041F6] text-white">
                    Stage {stageIdx + 1} • {stage.level}
                  </span>
                  <h2 className="break-words text-lg font-black tracking-tight [overflow-wrap:anywhere]">{stage.title}</h2>
                  <p className="break-words text-xs text-slate-300 font-medium [overflow-wrap:anywhere]">{stage.description}</p>
                </div>
                <div className="size-10 shrink-0 rounded-2xl bg-white/10 flex items-center justify-center text-white sm:size-12">
                  <Award className="w-6 h-6 text-amber-400" />
                </div>
              </div>

              {/* Chapters & Nodes on Map */}
              {stage.chapters.map((chapter) => (
                <div
                  key={chapter.id}
                  className="p-4 sm:p-6 rounded-3xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 shadow-sm relative overflow-hidden space-y-4 sm:space-y-6"
                >
                  {/* Chapter Header */}
                  <div className="flex min-w-0 flex-col items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#2041F6] dark:text-blue-400">
                        {chapter.biome} BIOME
                      </span>
                      <h3 className="break-words text-base font-extrabold text-slate-900 dark:text-white mt-0.5 [overflow-wrap:anywhere]">
                        {chapter.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {chapter.description}
                      </p>
                    </div>

                    <div
                      className="max-w-full break-words px-2.5 py-1 rounded-xl text-xs font-bold text-white shadow-xs"
                      style={{ backgroundColor: chapter.themeColor }}
                    >
                      Checkpoint ≥ 80%
                    </div>
                  </div>

                  {/* Adventure Trail Path: Line placed at the start of stage (left rail), illuminated up to current progress */}
                  <div className="relative py-2 space-y-4">
                    {chapter.lessons.map((lesson, lesIdx) => {
                      const prog = progressMap.get(lesson.id);
                      const status = prog?.status || (lesIdx === 0 ? 'AVAILABLE' : 'LOCKED');
                      const isCompleted = status === 'COMPLETED' || status === 'MASTERED';
                      const isReady = status === 'IN_PROGRESS' || status === 'AVAILABLE' || status === 'RETAKE_REQUIRED';
                      const isSelected = selectedNode?.id === lesson.id;
                      const isCheckpoint = lesson.type === 'CHECKPOINT';
                      const isLast = lesIdx === chapter.lessons.length - 1;

                      // Glow line up to current learned node ("học đến đâu sáng đến đó để ở đầu chặng đi")
                      const isTrailIlluminated = isCompleted;

                      let nodeBg = 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-300 dark:border-slate-700';
                      let badgeIcon = <Lock className="w-4 h-4" />;
                      let statusText = 'Đang khóa';

                      if (status === 'MASTERED') {
                        nodeBg = 'bg-amber-500/15 text-amber-500 border-amber-500 shadow-amber-500/20 shadow-md ring-2 ring-amber-400/30';
                        badgeIcon = <Crown className="w-5 h-5 text-amber-500 fill-amber-500" />;
                        statusText = `Mastered (${prog?.score ?? 0}%)`;
                      } else if (status === 'COMPLETED') {
                        nodeBg = 'bg-emerald-500/15 text-emerald-500 border-emerald-500 shadow-emerald-500/20 shadow-md ring-2 ring-emerald-400/30';
                        badgeIcon = <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
                        statusText = `Hoàn thành (${prog?.score || 80}%)`;
                      } else if (status === 'IN_PROGRESS' || status === 'AVAILABLE') {
                        nodeBg = 'bg-emerald-800 text-white border-emerald-800 shadow-md shadow-emerald-900/20 ring-2 ring-emerald-700/20';
                        badgeIcon = <Play className="w-5 h-5 fill-white ml-0.5" />;
                        statusText = 'Sẵn sàng học';
                      } else if (status === 'RETAKE_REQUIRED') {
                        nodeBg = 'bg-rose-500/15 text-rose-500 border-rose-500 shadow-rose-500/20 shadow-md';
                        badgeIcon = <AlertCircle className="w-5 h-5 text-rose-500" />;
                        statusText = `Cần ôn luyện lại (${prog?.score || 60}%)`;
                      }

                      return (
                        <div
                          key={lesson.id}
                          className="relative flex items-stretch gap-3 sm:gap-4 group"
                        >
                          {/* Left Rail: Milestone Circle + Illuminated Progress Line */}
                          <div className="flex flex-col items-center shrink-0 w-12 sm:w-14 relative z-10">
                            {/* Milestone Circle at start of chặng */}
                            <button
                              type="button"
                              onClick={() => handleSelectNode(lesson, chapter)}
                              className={`size-11 sm:size-14 rounded-xl sm:rounded-2xl flex items-center justify-center border-2 transition-all cursor-pointer ${nodeBg} ${
                                isSelected ? 'scale-105' : 'hover:scale-102'
                              }`}
                              title={statusText}
                            >
                              {badgeIcon}
                            </button>

                            {/* Trail segment to next milestone: glowing only up to user's learned progress */}
                            {!isLast && (
                              <div className="flex-1 w-1.5 min-h-[28px] my-1 rounded-full relative overflow-hidden bg-slate-200 dark:bg-slate-800">
                                <div
                                  className={`w-full h-full transition-all duration-500 ${
                                    isTrailIlluminated
                                      ? 'bg-gradient-to-b from-[#2041F6] via-blue-500 to-cyan-400 shadow-[0_0_10px_rgba(32,65,246,0.85)]'
                                      : isReady
                                      ? 'bg-gradient-to-b from-[#2041F6]/60 to-transparent'
                                      : 'bg-transparent'
                                  }`}
                                />
                              </div>
                            )}
                          </div>

                          {/* Lesson Details Card (full flex width on right) */}
                          <button
                            type="button"
                            onClick={() => handleSelectNode(lesson, chapter)}
                            className={`min-w-0 flex-1 p-3 sm:p-4 rounded-xl sm:rounded-2xl border flex items-center justify-between gap-2 sm:gap-3 text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-700 shadow-sm ring-1 ring-emerald-700/20'
                                : 'bg-white/80 dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  {isCheckpoint ? 'Checkpoint Sát Hạch' : `Bài ${lesIdx + 1} • ${lesson.type}`}
                                </span>
                                {isCheckpoint && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[9px] font-black uppercase border border-amber-500/20">
                                    Điểm mốc
                                  </span>
                                )}
                              </div>
                              <h4 className="break-words text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-0.5 [overflow-wrap:anywhere]">
                                {lesson.title}
                              </h4>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                <span>{lesson.durationMinutes} phút</span>
                                <span>•</span>
                                <span className={`font-semibold ${
                                  status === 'MASTERED'
                                    ? 'text-amber-500'
                                    : status === 'COMPLETED'
                                    ? 'text-emerald-500'
                                    : status === 'RETAKE_REQUIRED'
                                    ? 'text-rose-500'
                                    : 'text-[#2041F6] dark:text-blue-400'
                                }`}>
                                  {statusText}
                                </span>
                              </div>
                            </div>

                            <ChevronRight
                              className={`w-4 h-4 text-slate-400 transition-transform shrink-0 ${
                                isSelected ? 'translate-x-1 text-emerald-800 dark:text-emerald-300' : 'group-hover:text-emerald-800 dark:group-hover:text-emerald-300'
                              }`}
                            />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Right Column: Node Detail Panel (Sticky) */}
        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-6">
          {selectedNode ? (
            <div className="p-6 rounded-3xl bg-white/95 dark:bg-slate-900/95 border-2 border-[#2041F6]/30 dark:border-[#2041F6]/40 shadow-xl space-y-5 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="max-w-full break-words text-[11px] font-black uppercase px-2.5 py-1 rounded-lg bg-[#2041F6]/10 text-[#2041F6] dark:text-blue-400 border border-[#2041F6]/20">
                  {selectedNode.type} MODULE
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {selectedNode.durationMinutes} phút • +50 XP
                </span>
              </div>

              <div>
                <h3 className="break-words text-xl font-black text-slate-900 dark:text-white leading-tight [overflow-wrap:anywhere]">
                  {selectedNode.title}
                </h3>
                <p className="break-words text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed font-medium [overflow-wrap:anywhere]">
                  {selectedNode.objective}
                </p>
              </div>

              {/* Skills Practiced */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Kỹ Năng Rèn Luyện
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.skills.map((skill, sIdx) => (
                    <span
                      key={sIdx}
                      className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Mastery & Attempt Info */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Trạng thái:</span>
                  <strong className="text-[#2041F6] dark:text-blue-400 font-extrabold uppercase text-[11px]">
                    {selectedNodeProgress?.status || 'Sẵn sàng học'}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Điểm cao nhất:</span>
                  <strong className="text-slate-900 dark:text-white font-extrabold">
                    {selectedNodeProgress?.score || 0}%
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Số lần làm:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-bold">
                    {selectedNodeProgress?.attemptCount || 0} lần
                  </span>
                </div>
              </div>

              {selectedNodeProgress?.status === 'RETAKE_REQUIRED' && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs space-y-1">
                  <strong className="flex items-center gap-1 font-bold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Cần cải thiện năng lực</span>
                  </strong>
                  <p className="text-[11px] leading-relaxed">
                    Điểm số bài học trước đạt {selectedNodeProgress.score}%, dưới ngưỡng yêu cầu 80%. Hãy làm lại bài học để củng cố phản xạ!
                  </p>
                </div>
              )}

              <button
                onClick={() => handleStartLesson(selectedNode)}
                disabled={selectedNodeProgress?.status === 'LOCKED'}
                className="w-full py-4 rounded-2xl bg-[#2041F6] hover:bg-[#1a35cc] disabled:opacity-40 disabled:hover:bg-[#2041F6] text-white font-black text-sm shadow-xl shadow-[#2041F6]/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {selectedNodeProgress?.status === 'LOCKED' ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Cần hoàn thành bài trước</span>
                  </>
                ) : selectedNodeProgress?.status === 'MASTERED' ? (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Ôn tập lại bài học (Mastered)</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-white" />
                    <span>Bắt Đầu Bài Học Ngay</span>
                    <ArrowRight className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="p-8 rounded-3xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-center flex flex-col items-center justify-center min-h-[220px] space-y-2.5">
              <Compass className="w-8 h-8 text-[#2041F6]/70 dark:text-blue-400/70 mb-1 animate-pulse" />
              <p className="text-xs text-slate-600 dark:text-slate-400 font-bold max-w-[240px] leading-relaxed">
                Chọn một bài học trên bản đồ để xem chi tiết mục tiêu và bắt đầu trải nghiệm.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 6. Interactive Multi-Activity Lesson Modal */}
      {activeLessonSession && (
        <ModalPortal isOpen={Boolean(activeLessonSession)} onClose={() => setActiveLessonSession(null)}>
          <div className="my-3 max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xl sm:my-8 sm:space-y-6 sm:rounded-3xl sm:p-8 dark:border-slate-800 dark:bg-slate-900 space-y-5">
            <div className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase text-[#2041F6] dark:text-blue-400 tracking-wider">
                  {activeLessonSession.type} SESSION • BƯỚC {currentStep + 1} / 5
                </span>
                <h3 className="mt-0.5 break-words text-lg font-black text-slate-900 dark:text-white [overflow-wrap:anywhere]">
                  {activeLessonSession.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveLessonSession(null)}
                aria-label="Đóng bài học"
                className="min-h-11 min-w-11 shrink-0 rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Lesson activity progress */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
              {activeLessonSession.activities.map((activity) => activity.type).map(
                (stepName, sIdx) => (
                  <div key={sIdx} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className={`w-full h-1.5 rounded-full transition-all ${
                        currentStep === sIdx
                          ? 'bg-[#2041F6]'
                          : currentStep > sIdx
                          ? 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <span
                      className={`text-[9px] font-extrabold truncate hidden sm:block ${
                        currentStep === sIdx
                          ? 'text-[#2041F6] dark:text-blue-400'
                          : currentStep > sIdx
                          ? 'text-emerald-500'
                          : 'text-slate-400'
                      }`}
                    >
                      {stepName}
                    </span>
                  </div>
                )
              )}
            </div>

            {/* Step Body */}
            {!sessionCompleted ? (
              <div className="min-w-0 space-y-5">
                {currentActivity ? (
                  <section className="min-w-0 space-y-4">
                    <h4 className="break-words text-base font-semibold [overflow-wrap:anywhere]">{currentActivity.title}</h4>
                    <p className="break-words text-sm [overflow-wrap:anywhere]">{currentActivity.instructions}</p>
                    {currentActivity.content?.items?.map((item: { word?: string; ipa?: string; meaning?: string; example?: string }, index: number) => (
                      <div key={index} className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
                        <p className="break-words font-semibold [overflow-wrap:anywhere]">{item.word} {item.ipa}</p>
                        <p className="break-words [overflow-wrap:anywhere]">{item.meaning}</p>
                        {item.example && <p className="mt-1 break-words [overflow-wrap:anywhere]">{item.example}</p>}
                      </div>
                    ))}
                    {['rules', 'templates'].flatMap((key) => Array.isArray(currentActivity.content?.[key]) ? currentActivity.content[key] : []).map((line, index) => (
                      <p key={index} className="break-words rounded-lg bg-slate-100 p-3 text-sm [overflow-wrap:anywhere] dark:bg-slate-800">{line}</p>
                    ))}
                    {['transcript', 'summary', 'tip', 'rule'].map((key) => typeof currentActivity.content?.[key] === 'string' && (
                      <p key={key} className="break-words rounded-lg bg-slate-100 p-3 text-sm [overflow-wrap:anywhere] dark:bg-slate-800">{currentActivity.content[key]}</p>
                    ))}
                    {activityQuestions.map(({ key, prompt, options }) => (
                      <fieldset key={key} className="min-w-0 space-y-2">
                        <legend className="mb-2 break-words text-sm font-semibold [overflow-wrap:anywhere]">{prompt}</legend>
                        {options ? (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {options.map((option) => (
                              <label key={option} className="flex min-h-11 min-w-0 items-start gap-2 rounded-lg border border-slate-300 p-3 text-sm dark:border-slate-700">
                                <input type="radio" name={key} value={option} checked={userAnswers[key] === option}
                                  onChange={() => setUserAnswers((previous) => ({ ...previous, [key]: option }))} />
                                <span className="break-words [overflow-wrap:anywhere]">{option}</span>
                              </label>
                            ))}
                          </div>
                        ) : (
                          <input value={userAnswers[key] ?? ''} aria-label={prompt}
                            onChange={(event) => setUserAnswers((previous) => ({ ...previous, [key]: event.target.value }))}
                            className="min-h-11 w-full rounded-lg border border-slate-300 bg-transparent px-3 dark:border-slate-700" />
                        )}
                      </fieldset>
                    ))}
                  </section>
                ) : <p role="status">Bài học chưa có hoạt động.</p>}
                {lessonError && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{lessonError}</p>}

                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                  <button
                    disabled={currentStep === 0}
                    onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs disabled:opacity-30 cursor-pointer flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>

                  {!lastActivity ? (
                    <button
                      disabled={!currentActivity || !currentAnswered}
                      onClick={() => setCurrentStep((prev) => prev + 1)}
                      className="px-5 py-2.5 rounded-xl bg-[#2041F6] hover:bg-[#1a35cc] text-white font-black text-xs shadow-md shadow-[#2041F6]/30 transition cursor-pointer flex items-center gap-1.5"
                    >
                      <span>Bước tiếp theo</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={handleFinishLesson}
                      disabled={submittingProgress || !currentAnswered}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/30 transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{submittingProgress ? 'Đang lưu...' : 'Hoàn Thành Bài Học'}</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-8 text-center space-y-4 animate-scale-in">
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-500 mx-auto flex items-center justify-center shadow-lg">
                  <Award className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white">
                  {lessonOutcome?.isPassed ? 'Đã hoàn thành bài học' : 'Bài học cần luyện thêm'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
                  {activeLessonSession.activities.flatMap(getCurriculumQuestions).length ? `Điểm bài học: ${lessonOutcome?.score ?? 0}%.` : 'Đã đọc hết nội dung.'}{' '}
                  {roadmap?.isBaseline ? 'Kết quả của bài xem thử chỉ hiển thị ở đây.' : 'Lần làm này đã được lưu vào lộ trình.'}
                </p>

                <button
                  onClick={() => {
                    setActiveLessonSession(null);
                    setSessionCompleted(false);
                  }}
                  className="w-full max-w-sm mx-auto py-3.5 rounded-2xl bg-[#2041F6] hover:bg-[#1a35cc] text-white font-black text-xs shadow-lg shadow-[#2041F6]/30 transition cursor-pointer"
                >
                  Quay lại Bản Đồ Học Tập
                </button>
              </div>
            )}
          </div>
        </ModalPortal>
      )}

      {/* 7. Redesigned Custom Roadmap & Goal Setting Modal (Using ModalPortal + Dimmed Blurred Backdrop + System Styled Selectors) */}
      {showConfigModal && (
        <ModalPortal isOpen={showConfigModal} onClose={() => setShowConfigModal(false)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl space-y-5 animate-scale-in text-left">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#2041F6]/10 text-[#2041F6] flex items-center justify-center">
                  <Sliders className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Tùy Chỉnh Lộ Trình ({activeLanguage.name})
                  </h3>
                  <span className="text-[10px] text-slate-500 font-bold block">
                    Hệ thống AI sẽ tái cấu trúc bản đồ học tập dựa trên lựa chọn này
                  </span>
                </div>
              </div>
              <button
                onClick={() => setShowConfigModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Custom Title Input */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Tên lộ trình riêng (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={`VD: Lộ trình chinh phục ${activeLanguage.name} 60 ngày`}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#2041F6] focus:ring-2 focus:ring-[#2041F6]/20 transition"
                />
              </div>

              {/* Language-Aware Level Selector Cards (No ugly raw native select!) */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Trình độ mục tiêu ({activeLanguage.name})
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {getLevelsForLanguage(activeLanguage.id).map((lvl) => {
                    const isSelected = targetLevel === lvl.val;
                    return (
                      <button
                        key={lvl.val}
                        type="button"
                        onClick={() => setTargetLevel(lvl.val)}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#2041F6]/10 border-[#2041F6] text-[#2041F6] ring-2 ring-[#2041F6]/20 font-black shadow-xs'
                            : 'bg-slate-50/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-xs">{lvl.val}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200/60 dark:bg-slate-700 font-mono">
                            {lvl.cefr}
                          </span>
                        </div>
                        <span className="text-[11px] block mt-1 font-medium truncate opacity-90">
                          {lvl.label.replace(/^JLPT\s|^TOPIK\s|^HSK\s|^[A-Z0-9]+\s/, '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Goal Select Cards (System styled cards with icons) */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Mục tiêu trọng tâm
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {goalOptions.map((g) => {
                    const isSelected = learningGoal === g.id;
                    const IconComp = g.icon;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setLearningGoal(g.id)}
                        className={`p-3 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-indigo-500/10 border-indigo-500 text-indigo-600 dark:text-indigo-400 ring-2 ring-indigo-500/20 font-black'
                            : 'bg-slate-50/80 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          <IconComp className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-xs font-extrabold truncate">{g.title}</span>
                        </div>
                        <span className="text-[10px] leading-tight opacity-80 font-medium line-clamp-2">
                          {g.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Daily Minutes Selection */}
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Thời lượng học mỗi ngày (phút)
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {[10, 15, 20, 30, 45].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDailyMinutes(m)}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        dailyMinutes === m
                          ? 'bg-[#2041F6] text-white border-[#2041F6] shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Concise Save Button as requested by user */}
            <div className="pt-2 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowConfigModal(false)}
                className="flex-1 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveCustomRoadmap}
                disabled={applyingPreset}
                className="flex-1 py-3 rounded-2xl bg-[#2041F6] hover:bg-[#1a35cc] text-white font-black text-xs shadow-lg shadow-[#2041F6]/30 transition disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{applyingPreset ? 'Đang lưu...' : 'Lưu'}</span>
              </button>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
