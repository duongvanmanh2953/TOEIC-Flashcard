import type { ActivityDay } from '@vocabflow/shared';
import { ActivityHeatmap } from '@vocabflow/shared/src/components/activity/ActivityHeatmap';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import {
  Award,
  Flame,
  TrendingUp,
  Brain,
  Sparkles,
  Zap,
  BookCheck,
  PenTool,
  GraduationCap,
  Headphones,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Activity,
  Layers,
} from 'lucide-react';
import { FeatureLock } from '../components/common/FeatureLock';
import { useAuth } from '../contexts/AuthContext';
import { VocabularyXRay } from '../components/vocabflow/VocabularyXRay';
import { SmartQueueBar } from '../components/vocabflow/SmartQueueBar';
import { ConfusionPairsCard } from '../components/vocabflow/ConfusionPairsCard';
import { VocabularyCaptureModal } from '../components/vocabflow/VocabularyCaptureModal';
import { WordDiagnosticModal } from '../components/vocabflow/WordDiagnosticModal';
import './ProgressAnalyticsPage.css';

interface UnifiedSummary {
  ums: number;
  componentScores: {
    vocab: number;
    grammar: number;
    exam: number;
    writing: number;
    listening: number;
  };
  radarMetrics: Array<{
    subject: string;
    score: number;
    fullMark: number;
  }>;
  forgettingCurve: Array<{
    day: string;
    retention: number;
  }>;
  slipRiskWords: Array<{
    word: string;
    pos: string;
    meaning: string;
    riskScore: number;
  }>;
  recommendations: Array<{
    type: string;
    title: string;
    desc: string;
    actionUrl: string;
  }>;
}

export const ProgressAnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [unifiedSummary, setUnifiedSummary] = useState<UnifiedSummary | null>(null);
  const [activity, setActivity] = useState<ActivityDay[] | null>(null);
  const [loading, setLoading] = useState(true);

  // VocabFlow Modals
  const [captureModalOpen, setCaptureModalOpen] = useState(false);
  const [inspectedWordId, setInspectedWordId] = useState<string | null>(null);

  useEffect(() => {
    Promise.allSettled([
      api.get('/dashboard'),
      api.get('/progress/unified-summary'),
      api.get(`/dashboard/heatmap?year=${new Date().getUTCFullYear()}`),
    ]).then(([dashRes, progRes, activityRes]) => {
      if (activityRes.status === 'fulfilled') {
        const days = activityRes.value.data?.data ?? activityRes.value.data;
        if (Array.isArray(days)) setActivity(days);
      }
      if (dashRes.status === 'fulfilled' && dashRes.value?.data) {
        const payload = dashRes.value.data?.data || dashRes.value.data;
        setData(payload);
      }
      if (progRes.status === 'fulfilled' && progRes.value?.data) {
        const progData = progRes.value.data?.data || progRes.value.data;
        setUnifiedSummary(progData);
      }
      setLoading(false);
    });
  }, []);

  const achievements = [
    { code: 'FIRST_WORD', name: 'Bước Đầu Tiên', desc: 'Học từ vựng đầu tiên', unlocked: true },
    { code: 'STREAK_3', name: 'Khởi Động Thói Quen', desc: 'Duy trì chuỗi 3 ngày', unlocked: (data?.streak || 0) >= 3 },
    { code: 'STREAK_7', name: 'Bậc Thầy Bền Bỉ', desc: 'Duy trì chuỗi 7 ngày', unlocked: (data?.streak || 0) >= 7 },
    { code: 'VOCAB_50', name: 'Xây Dựng Vốn Từ', desc: 'Thực hành 50 từ vựng', unlocked: (data?.stats?.totalTracked || 0) >= 50 },
    { code: 'MASTER_10', name: 'Ghi Nhớ Vĩnh Viễn', desc: 'Đạt 100% Mastery cho 10 từ', unlocked: (data?.stats?.mastered || 0) >= 10 },
  ];

  // Helper for SVG Radar chart
  const renderRadarPolygon = (metrics: Array<{ score: number }>, radius: number, center: number) => {
    const total = metrics.length;
    return metrics
      .map((m, i) => {
        const angle = (Math.PI * 2 / total) * i - Math.PI / 2;
        const dist = (m.score / 100) * radius;
        const x = center + dist * Math.cos(angle);
        const y = center + dist * Math.sin(angle);
        return `${x},${y}`;
      })
      .join(' ');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const umsScore = unifiedSummary?.ums ?? 72;
  const radarMetrics = unifiedSummary?.radarMetrics || [
    { subject: 'Từ vựng (Vocab)', score: 75, fullMark: 100 },
    { subject: 'Ngữ pháp (Grammar)', score: 68, fullMark: 100 },
    { subject: 'Kỹ năng Nghe (Listening)', score: 70, fullMark: 100 },
    { subject: 'Đọc hiểu (Reading)', score: 65, fullMark: 100 },
    { subject: 'Viết chữ (Writing)', score: 58, fullMark: 100 },
    { subject: 'Phản xạ (Reaction)', score: 80, fullMark: 100 },
  ];

  const radarCenter = 130;
  const radarRadius = 90;
  const forgettingCurve = unifiedSummary?.forgettingCurve || [
    { day: '0d', retention: 100 }, { day: '1d', retention: 78 }, { day: '3d', retention: 65 },
    { day: '7d', retention: 55 }, { day: '14d', retention: 48 }, { day: '30d', retention: 42 },
    { day: '60d', retention: 38 },
  ];
  const curvePoints = forgettingCurve.map((item, index) => ({
    x: 42 + (forgettingCurve.length > 1 ? index * (454 / (forgettingCurve.length - 1)) : 227),
    y: 20 + (100 - Math.max(0, Math.min(100, item.retention))) * 1.6,
  }));
  const curvePath = curvePoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');

  return (
    <div className="progress-analytics min-h-full w-full space-y-6 animate-fade-in pb-16">
      {/* Header */}
      <header className="learning-feature learning-feature--progress progress-page-header">
        <div className="self-center">
          <h1 className="font-extrabold">Tiến độ học tập</h1>
          <p className="mt-2 text-sm">
            Theo dõi từ vựng, ngữ pháp, nghe, viết và bài thi qua chỉ số UMS.
          </p>
          <button
            onClick={() => setCaptureModalOpen(true)}
            className="btn-glass-primary mt-4 min-h-11 inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Quét văn bản thực tế</span>
          </button>
        </div>
      </header>

      {/* Hero UMS Banner: Unified Mastery Score Card */}
      <div className="progress-ums-banner relative overflow-hidden p-6 md:p-8">

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Gauge & Score */}
          <div className="lg:col-span-4 flex flex-col items-center sm:flex-row sm:items-center lg:flex-col lg:items-center gap-5 text-center sm:text-left lg:text-center">
            <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
              <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="transparent"
                  stroke="var(--progress-line)"
                  strokeWidth="10"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  fill="transparent"
                  stroke="var(--progress-accent)"
                  strokeWidth="10"
                  strokeDasharray={`${(umsScore / 100) * 314} 314`}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-black tracking-tight">{umsScore}</span>
                <span className="text-[10px] uppercase font-bold text-[var(--progress-muted)] tracking-wider">/ 100 UMS</span>
              </div>
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-primary-soft)] border border-[var(--progress-line)] text-xs font-black tracking-wide text-[var(--progress-accent)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  {umsScore >= 85 ? 'Cấp độ: Cao thủ (Mastery)' : umsScore >= 70 ? 'Cấp độ: Tinh thông (Proficient)' : 'Cấp độ: Đang phát triển'}
                </span>
              </div>
              <p className="text-xs text-[var(--progress-muted)] mt-2 max-w-xs">
                Chỉ số thông thạo tổng hợp tính bằng trọng số khoa học theo tiêu chuẩn CEFR & FSRS v4.
              </p>
            </div>
          </div>

          {/* Breakdown Formula & Component Chips */}
          <div className="lg:col-span-8 space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--surface-2)] border border-[var(--progress-line)]">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold text-[var(--progress-muted)] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[var(--progress-accent)]" />
                  <span>Công thức Unified Mastery Score:</span>
                </span>
                <span className="text-[11px] tabular-nums text-[var(--progress-accent)]">
                  0.35V + 0.25G + 0.15L + 0.10W + 0.15E
                </span>
              </div>

              {/* 5 Component Progress Bars */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                <div className="p-2.5 rounded-xl border border-[var(--progress-line)]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--progress-ink)]">
                      <Brain className="w-3.5 h-3.5 text-[var(--progress-accent)]" /> Từ vựng (35%)
                    </span>
                    <span className="tabular-nums font-bold text-[var(--progress-accent)]">
                      {unifiedSummary?.componentScores?.vocab ?? 75}%
                    </span>
                  </div>
                  <div className="progress-ums-track h-1.5 rounded-full overflow-hidden">
                    <div
                      className="progress-ums-fill h-full rounded-full"
                      style={{ width: `${unifiedSummary?.componentScores?.vocab ?? 75}%` }}
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--progress-line)]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--progress-ink)]">
                      <BookCheck className="w-3.5 h-3.5 text-[var(--progress-accent)]" /> Ngữ pháp (25%)
                    </span>
                    <span className="tabular-nums font-bold text-[var(--progress-accent)]">
                      {unifiedSummary?.componentScores?.grammar ?? 68}%
                    </span>
                  </div>
                  <div className="progress-ums-track h-1.5 rounded-full overflow-hidden">
                    <div
                      className="progress-ums-fill h-full rounded-full"
                      style={{ width: `${unifiedSummary?.componentScores?.grammar ?? 68}%` }}
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--progress-line)]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--progress-ink)]">
                      <Headphones className="w-3.5 h-3.5 text-[var(--progress-accent)]" /> Nghe (15%)
                    </span>
                    <span className="tabular-nums font-bold text-[var(--progress-accent)]">
                      {unifiedSummary?.componentScores?.listening ?? 70}%
                    </span>
                  </div>
                  <div className="progress-ums-track h-1.5 rounded-full overflow-hidden">
                    <div
                      className="progress-ums-fill h-full rounded-full"
                      style={{ width: `${unifiedSummary?.componentScores?.listening ?? 70}%` }}
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--progress-line)]">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--progress-ink)]">
                      <PenTool className="w-3.5 h-3.5 text-[var(--progress-accent)]" /> Viết chữ (10%)
                    </span>
                    <span className="tabular-nums font-bold text-[var(--progress-accent)]">
                      {unifiedSummary?.componentScores?.writing ?? 58}%
                    </span>
                  </div>
                  <div className="progress-ums-track h-1.5 rounded-full overflow-hidden">
                    <div
                      className="progress-ums-fill h-full rounded-full"
                      style={{ width: `${unifiedSummary?.componentScores?.writing ?? 58}%` }}
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl border border-[var(--progress-line)] sm:col-span-2 md:col-span-1">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5 font-bold text-[var(--progress-ink)]">
                      <GraduationCap className="w-3.5 h-3.5 text-[var(--progress-accent)]" /> Bài thi (15%)
                    </span>
                    <span className="tabular-nums font-bold text-[var(--progress-accent)]">
                      {unifiedSummary?.componentScores?.exam ?? 65}%
                    </span>
                  </div>
                  <div className="progress-ums-track h-1.5 rounded-full overflow-hidden">
                    <div
                      className="progress-ums-fill h-full rounded-full"
                      style={{ width: `${unifiedSummary?.componentScores?.exam ?? 65}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Smart Review Queue Micro-learning Bar */}
      <SmartQueueBar />

      {/* Core Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="progress-stat-card p-6 rounded-3xl border border-[var(--progress-line)] space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Tổng từ đang theo dõi</span>
            <Brain className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-3xl font-black text-slate-900 dark:text-slate-100">
            {data?.stats?.totalTracked || 0}
          </p>
          <div className="text-xs text-slate-400">
            {data?.stats?.mastered || 0} từ đã thuộc vĩnh viễn (Mastered)
          </div>
        </div>

        <div className="progress-stat-card p-6 rounded-3xl border border-[var(--progress-line)] space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Độ nhớ trung bình (Retention)</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
            {data?.mastery || 0}%
          </p>
          <div className="text-xs text-slate-400">Dựa trên xác suất gợi nhớ FSRS v4</div>
        </div>

        <div className="progress-stat-card p-6 rounded-3xl border border-[var(--progress-line)] space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase">
            <span>Chuỗi kỷ lục</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-3xl font-black text-amber-500">{data?.longestStreak || 0} ngày</p>
          <div className="text-xs text-slate-400">Chuỗi hiện tại: {data?.streak || 0} ngày</div>
        </div>
      </div>

      {/* 2 Columns: 6-Axis Radar Spiderweb + Ebbinghaus Forgetting Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Radar Chart */}
        <div className="progress-chart-panel p-6 md:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>Radar Năng Lực 6 Chiều (Skill Radar)</span>
              </h3>
              <p className="text-xs text-slate-500">Đánh giá cân bằng giữa tiếp nhận (receptive) và sản sinh (productive)</p>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50">
              6D
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            {/* SVG Spiderweb Chart */}
            <div className="relative shrink-0">
              <svg width="260" height="260" viewBox="0 0 260 260" role="img" aria-label="Biểu đồ radar năng lực sáu kỹ năng">
                <title>Điểm năng lực theo từng kỹ năng, thang điểm từ 0 đến 100</title>
                {/* Concentric grid polygons */}
                {[0.2, 0.4, 0.6, 0.8, 1.0].map((ratio) => {
                  const points = radarMetrics.map((_, i) => {
                    const angle = (Math.PI * 2 / radarMetrics.length) * i - Math.PI / 2;
                    const dist = ratio * radarRadius;
                    return `${radarCenter + dist * Math.cos(angle)},${radarCenter + dist * Math.sin(angle)}`;
                  }).join(' ');
                  return (
                    <polygon
                      key={ratio}
                      points={points}
                      fill="none"
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                      opacity={ratio === 1 ? 0.8 : 0.42}
                    />
                  );
                })}

                {/* Axes radiating outward */}
                {radarMetrics.map((_, i) => {
                  const angle = (Math.PI * 2 / radarMetrics.length) * i - Math.PI / 2;
                  const x2 = radarCenter + radarRadius * Math.cos(angle);
                  const y2 = radarCenter + radarRadius * Math.sin(angle);
                  return (
                    <line
                      key={i}
                      x1={radarCenter}
                      y1={radarCenter}
                      x2={x2}
                      y2={y2}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Player polygon */}
                <polygon
                  points={renderRadarPolygon(radarMetrics, radarRadius, radarCenter)}
                  fill="var(--color-primary-soft)"
                  stroke="var(--progress-accent)"
                  strokeWidth="3"
                />

                {/* Markers at points */}
                {radarMetrics.map((m, i) => {
                  const angle = (Math.PI * 2 / radarMetrics.length) * i - Math.PI / 2;
                  const dist = (m.score / 100) * radarRadius;
                  const x = radarCenter + dist * Math.cos(angle);
                  const y = radarCenter + dist * Math.sin(angle);
                  return (
                    <circle
                      key={i}
                      cx={x}
                      cy={y}
                      r="4"
                      fill="var(--progress-accent)"
                      stroke="var(--color-surface)"
                      strokeWidth="2"
                    />
                  );
                })}
              </svg>
            </div>

            {/* Metrics List */}
            <div className="w-full space-y-2 flex-1">
              {radarMetrics.map((metric, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400 font-medium truncate pr-2">
                    {metric.subject}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-sky-400 rounded-full"
                        style={{ width: `${metric.score}%` }}
                      />
                    </div>
                    <span className="font-bold text-slate-900 dark:text-white w-10 text-right tabular-nums">
                      {metric.score}<span className="text-slate-500">%</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Ebbinghaus Forgetting Curve */}
        <div className="progress-chart-panel p-6 md:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Đường Cong Quên Lãng (Forgetting Curve)</span>
              </h3>
              <p className="text-xs text-slate-500">Dự báo suy giảm xác suất gợi nhớ FSRS theo thời gian</p>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50">
              Ebbinghaus
            </span>
          </div>

          <div className="space-y-4">
            <div className="progress-curve-wrap">
              <svg className="progress-curve" viewBox="0 0 520 230" role="img" aria-label="Dự báo tỷ lệ ghi nhớ giảm theo số ngày kể từ lần học gần nhất">
                <title>Đường cong dự báo khả năng ghi nhớ</title>
                {[100, 75, 50, 25, 0].map(value => {
                  const y = 20 + (100 - value) * 1.6;
                  return <g key={value}>
                    <line x1="42" x2="500" y1={y} y2={y} className="progress-curve-grid" />
                    <text x="32" y={y + 4} textAnchor="end" className="progress-curve-axis">{value}%</text>
                  </g>;
                })}
                <path d={`${curvePath} L ${curvePoints[curvePoints.length - 1]?.x ?? 496} 180 L ${curvePoints[0]?.x ?? 42} 180 Z`} className="progress-curve-area" />
                <path d={curvePath} className="progress-curve-line" />
                {forgettingCurve.map((item, index) => {
                  const point = curvePoints[index];
                  return <g key={`${item.day}-${index}`}>
                    <circle cx={point.x} cy={point.y} r="5" className="progress-curve-dot"><title>{item.day}: {item.retention}% khả năng ghi nhớ</title></circle>
                    <text x={point.x} y="202" textAnchor="middle" className="progress-curve-axis">{item.day}</text>
                  </g>;
                })}
              </svg>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/50 dark:border-slate-700/50 flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-300">
                Ngưỡng ôn tập tối ưu để giữ độ nhớ trên 85%:
              </span>
              <span className="font-black text-indigo-600 dark:text-indigo-400">Chu kỳ ngày 1, 3 và 7</span>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Heatmap (Activity Calendar) */}
      <ActivityHeatmap days={activity ?? []} unavailable={activity === null} onYearChange={year => {
        api.get(`/dashboard/heatmap?year=${year}`).then(({ data: response }) => {
          const days = response?.data ?? response;
          if (Array.isArray(days)) setActivity(days);
        }).catch(() => setActivity(null));
      }} />

      {/* Slip Risk Words & Personalized Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Slip Risk Words */}
        <div className="p-6 md:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-base text-slate-900 dark:text-white">
                Từ Vựng Có Nguy Cơ Quên (Slip Risk)
              </h3>
            </div>
            <button
              onClick={() => navigate('/review')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>Ôn tập ngay</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {(unifiedSummary?.slipRiskWords && unifiedSummary.slipRiskWords.length > 0) ? (
              unifiedSummary.slipRiskWords.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-rose-50/60 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40 flex items-center justify-between"
                >
                  <div className="min-w-0 flex-1 mr-3">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {item.word}
                      </span>
                      {item.pos && (
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          ({item.pos})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      {item.meaning}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 block">
                      Rủi ro
                    </span>
                    <span className="text-xs font-black text-rose-600 dark:text-rose-400 tabular-nums">
                      {item.riskScore}%
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                Chúc mừng! Không có từ vựng nào nằm trong vùng nguy cơ trượt nhớ lúc này.
              </div>
            )}
          </div>
        </div>

        {/* Personalized Recommendations */}
        <div className="p-6 md:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <Zap className="w-5 h-5" />
            <h3 className="font-bold text-base text-slate-900 dark:text-white">
              Khuyến Nghị Học Tập Từ AI (FSRS Guidance)
            </h3>
          </div>

          <div className="space-y-3">
            {(unifiedSummary?.recommendations && unifiedSummary.recommendations.length > 0) ? (
              unifiedSummary.recommendations.map((rec, idx) => (
                <div
                  key={idx}
                  onClick={() => navigate(rec.actionUrl)}
                  className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/40 hover:border-indigo-400 transition-all cursor-pointer group flex items-start justify-between gap-3"
                >
                  <div>
                    <h4 className="text-xs font-black text-indigo-950 dark:text-indigo-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {rec.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      {rec.desc}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5 group-hover:translate-x-1 transition-transform" />
                </div>
              ))
            ) : (
              <div
                onClick={() => navigate('/review')}
                className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/40 hover:border-indigo-400 transition-all cursor-pointer flex items-center justify-between"
              >
                <div>
                  <h4 className="text-xs font-black text-indigo-950 dark:text-indigo-200">
                    Duy trì nhịp học hôm nay
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Hoàn thành phiên ôn tập flashcard đa chế độ để nâng điểm UMS lên nấc tiếp theo.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Vocabulary X-Ray Cognitive 5D Engine */}
      <VocabularyXRay
        onInspectWord={(wordId) => setInspectedWordId(wordId)}
        onOpenCapture={() => setCaptureModalOpen(true)}
      />

      {/* Confusion Engine: Frequently Confused Pairs */}
      <ConfusionPairsCard />

      {/* Achievements Section */}
      <div className="p-6 md:p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-indigo-600" />
            <h3 className="font-bold text-lg text-slate-900 dark:text-white">
              Danh Hiệu & Huy Chương (Achievements)
            </h3>
          </div>
          <span className="text-xs font-bold text-slate-400">
            {achievements.filter((a) => a.unlocked).length} / {achievements.length} Mở khóa
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {achievements.map((ach) => (
            <div
              key={ach.code}
              className={`p-4 rounded-2xl border transition flex items-center gap-3 ${
                ach.unlocked
                  ? 'bg-indigo-500/[0.06] dark:bg-indigo-500/[0.12] border-indigo-400/40 backdrop-blur-md'
                  : 'bg-transparent border-slate-200/50 dark:border-slate-800/50 opacity-40'
              }`}
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold shrink-0 ${
                  ach.unlocked
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                }`}
              >
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-sm leading-tight text-slate-900 dark:text-white">{ach.name}</h4>
                <p className="text-xs text-slate-500 mt-0.5">{ach.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* VocabFlow Modals */}
      <VocabularyCaptureModal
        isOpen={captureModalOpen}
        onClose={() => setCaptureModalOpen(false)}
      />

      <WordDiagnosticModal
        vocabularyId={inspectedWordId}
        onClose={() => setInspectedWordId(null)}
      />
    </div>
  );
};
