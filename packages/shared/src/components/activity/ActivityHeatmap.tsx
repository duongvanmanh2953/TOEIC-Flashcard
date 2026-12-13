import React, { useId, useMemo, useState } from 'react';
import type { ActivityDay } from '../../index';
import { ActivityDayDialog } from './ActivityDayDialog';
import './study-activity.css';

const number = new Intl.NumberFormat('vi-VN');
const dateLabel = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const weekdayLabels = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'];

function parseDay(date: string) { return new Date(`${date}T00:00:00Z`); }

export function ActivityHeatmap({
  days, unavailable = false, loading = false, onYearChange,
  currentStreak = 0, longestStreak = 0, showStudySummary = false, onStartReview, onReload,
}: {
  days: ActivityDay[];
  unavailable?: boolean;
  loading?: boolean;
  onYearChange?: (year: number) => void;
  currentStreak?: number;
  longestStreak?: number;
  showStudySummary?: boolean;
  onStartReview?: () => void;
  onReload?: () => void;
}) {
  const heading = useId();
  const currentYear = new Date().getUTCFullYear();
  const [year, setYear] = useState(currentYear);
  const [selectedDay, setSelectedDay] = useState<ActivityDay | null>(null);
  const availableYears = Array.from({ length: 5 }, (_, index) => currentYear - index);
  const yearDays = useMemo(() => days.filter(day => parseDay(day.date).getUTCFullYear() === year), [days, year]);
  const dayMap = useMemo(() => {
    const recordedDays = new Map(yearDays.map(day => [day.date, {
      ...day,
      level: (showStudySummary ? (day.minutes ?? 0) : day.count) > 0 ? Math.max(1, day.level) : 0,
    }]));
    const allDays = new Map<string, ActivityDay>();
    const date = new Date(Date.UTC(year, 0, 1));
    while (date.getUTCFullYear() === year) {
      const key = date.toISOString().slice(0, 10);
      allDays.set(key, recordedDays.get(key) ?? { date: key, count: 0, level: 0 });
      date.setUTCDate(date.getUTCDate() + 1);
    }
    return allDays;
  }, [yearDays, year, showStudySummary]);
  const calendarStart = new Date(Date.UTC(year, 0, 1));
  calendarStart.setUTCDate(calendarStart.getUTCDate() - ((calendarStart.getUTCDay() + 6) % 7));
  const weekCount = Math.ceil((Date.UTC(year + 1, 0, 1) - calendarStart.getTime()) / (7 * 86400000));
  const weeks = Array.from({ length: weekCount }, (_, column) =>
    Array.from({ length: 7 }, (_, row) => {
      const date = new Date(calendarStart);
      date.setUTCDate(calendarStart.getUTCDate() + column * 7 + row);
      return dayMap.get(date.toISOString().slice(0, 10));
    }),
  );
  const totalContributions = yearDays.reduce((sum, day) => sum + day.count, 0);
  const totalMinutes = yearDays.reduce((sum, day) => sum + (day.minutes ?? 0), 0);
  const studyTimeLabel = totalMinutes >= 60
    ? `${number.format(Math.floor(totalMinutes / 60))} giờ ${number.format(totalMinutes % 60)} phút học`
    : `${number.format(totalMinutes)} phút học`;
  const activeDays = yearDays.filter(day => (showStudySummary ? (day.minutes ?? 0) : day.count) > 0).length;
  const todayKey = new Date().toISOString().slice(0, 10);
  const studiedToday = showStudySummary
    ? (dayMap.get(todayKey)?.minutes ?? 0) > 0
    : (dayMap.get(todayKey)?.count ?? 0) > 0;
  const changeYear = (nextYear: number) => {
    setYear(nextYear);
    setSelectedDay(null);
    onYearChange?.(nextYear);
  };
  const monthStarts = Array.from({ length: 12 }, (_, month) => {
    const first = new Date(Date.UTC(year, month, 1));
    return {
      label: monthLabel.format(first),
      column: Math.floor((first.getTime() - calendarStart.getTime()) / (7 * 86400000)) + 1,
    };
  });

  return (
    <section className="study-heatmap" aria-labelledby={heading} aria-busy={loading}>
      <div className="study-heatmap-main">
        <header className="study-heatmap-header">
          <div>
            <h3 id={heading}>Nhật ký hoạt động</h3>
            <p>
              {showStudySummary
                ? <><strong>{number.format(activeDays)} ngày đã học</strong> trong năm {year} · {studyTimeLabel} · Chuỗi hiện tại {currentStreak} ngày</>
                : <><strong>{number.format(totalContributions)} lượt ôn tập</strong> trong năm {year}</>}
            </p>
          </div>
          {loading && <span className="study-heatmap-loading" role="status">Đang tải nhật ký…</span>}
        </header>

        {unavailable ? <div className="study-heatmap-unavailable" role="status"><span>Không tải được lịch sử ôn tập.</span>{(onReload || onYearChange) && <button type="button" onClick={onReload ?? (() => onYearChange?.(year))}>Tải lại</button>}</div> : (
          <>
            <div className="study-heatmap-chart" role="group" aria-label={`Lịch ôn tập năm ${year}`}>
              <div className="study-heatmap-weekdays" aria-hidden="true">
                {weekdayLabels.map((label, row) => <span key={row} style={{ gridRow: row + 2 }}>{label}</span>)}
              </div>
              <div className="study-heatmap-weeks" style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(0, 1fr))` }}>
                {monthStarts.filter((_, index) => [0, 3, 6, 9].includes(index)).map(({ label, column }, index) => (
                  <span key={`${year}-${index}`} className="study-heatmap-month" style={{ gridColumn: column, gridRow: 1 }}>{label}</span>
                ))}
                {weeks.flatMap((week, column) => week.map((day, row) => {
                  if (!day) return <span key={`empty-${column}-${row}`} className="study-heatmap-cell study-heatmap-empty-day" aria-hidden="true" style={{ gridColumn: column + 1, gridRow: row + 2 }} />;
                  const activityLabel = showStudySummary
                    ? `${number.format(day.minutes ?? 0)} phút học`
                    : `${number.format(day.count)} lượt ôn tập`;
                  const label = `${dateLabel.format(parseDay(day.date))} · ${activityLabel}`;
                  return <button key={day.date} type="button" className="study-heatmap-cell" data-level={day.level}
                    aria-label={`${label}. Xem chi tiết`} title={label}
                    onClick={() => setSelectedDay(day)} style={{ gridColumn: column + 1, gridRow: row + 2 }} />;
                }))}
              </div>
            </div>
            <footer className="study-heatmap-footer">
              <span className="study-heatmap-help">{showStudySummary ? <>Mức màu theo thời gian học · Kỷ lục dài nhất: <strong>{longestStreak} ngày</strong> · Bấm ô để xem chi tiết</> : 'Mỗi ô là một ngày · Bấm để xem chi tiết'}</span>
              <div className="study-heatmap-legend" role="group" aria-label="Mức độ hoạt động từ ít đến nhiều">
                <span>Ít</span>{[0, 1, 2, 3, 4].map(level => <span key={level} className="study-heatmap-cell" data-level={level} aria-hidden="true" />)}<span>Nhiều</span>
              </div>
            </footer>
          </>
        )}
      </div>

      <nav className="study-heatmap-years" aria-label="Chọn năm">
        {availableYears.map(value => <button key={value} type="button" aria-pressed={year === value}
          className={year === value ? 'is-active' : undefined} onClick={() => changeYear(value)}>{value}</button>)}
      </nav>
      {showStudySummary && onStartReview && year === currentYear && (
        <div className="study-heatmap-cta">
          <span>{studiedToday ? 'Bạn đã học hôm nay. Hãy giữ nhịp theo cách của bạn.' : 'Một phiên học ngắn hôm nay cũng đáng được ghi nhận.'}</span>
          <button type="button" onClick={onStartReview}>{studiedToday ? 'Ôn thêm' : 'Bắt đầu học'}</button>
        </div>
      )}
      <ActivityDayDialog day={selectedDay} showStudyTime={showStudySummary} onClose={() => setSelectedDay(null)} />
    </section>
  );
}
