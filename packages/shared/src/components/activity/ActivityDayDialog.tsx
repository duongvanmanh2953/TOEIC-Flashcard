import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { ActivityDay } from '../../index';
import './study-activity.css';

const number = new Intl.NumberFormat('vi-VN');
const dateLabel = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full', timeZone: 'UTC' });
const parseDay = (date: string) => new Date(`${date}T00:00:00Z`);

export function ActivityDayDialog({ day, onClose }: { day: ActivityDay | null; onClose: () => void }) {
  useEffect(() => {
    if (!day) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [day, onClose]);

  if (!day) return null;
  return createPortal(
    <div className="study-heatmap-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="study-heatmap-dialog" role="dialog" aria-modal="true" aria-labelledby="activity-day-dialog-title">
        <header>
          <div>
            <p>Chi tiết hoạt động</p>
            <h2 id="activity-day-dialog-title"><time dateTime={day.date}>{dateLabel.format(parseDay(day.date))}</time></h2>
          </div>
          <button type="button" autoFocus aria-label="Đóng chi tiết" onClick={onClose}>×</button>
        </header>
        <div className="study-heatmap-dialog-stat">
          <strong>{number.format(day.count)}</strong>
          <span>lượt ôn tập</span>
        </div>
        <p className="study-heatmap-dialog-note">
          {day.count > 0 ? `Bạn đã có ${number.format(day.count)} lượt ôn tập trong ngày này.` : 'Chưa ghi nhận lượt ôn tập trong ngày này.'}
        </p>
      </section>
    </div>,
    document.body,
  );
}
