import React from 'react';
import GlassCard from '../ui/GlassCard';
import clsx from 'clsx';

const relativeTime = (input) => {
  if (!input) return '';
  const date =
    typeof input === 'string' && /^\d{1,2}:\d{2}/.test(input)
      ? null
      : new Date(input);
  if (date && !Number.isNaN(date.getTime())) {
    const diff = Math.max(0, Date.now() - date.getTime());
    const sec = Math.floor(diff / 1000);
    if (sec < 30) return 'just now';
    if (sec < 60) return `${sec}s ago`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min} min ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} hr ago`;
    return date.toLocaleDateString();
  }
  return String(input);
};

const dotColor = (action = '', isSuccess) => {
  const a = action.toUpperCase();
  if (a.includes('GRANTED')) return 'vd-green';
  if (a.includes('DENIED'))  return 'vd-red';
  if (a.includes('UPLOAD'))  return 'vd-amber';
  if (typeof isSuccess === 'boolean') return isSuccess ? 'vd-green' : 'vd-red';
  return '';
};

const RecentActivity = React.forwardRef(function RecentActivity(
  { logs = [], expanded = false },
  ref,
) {
  const display = logs.slice(0, expanded ? 30 : 10);

  return (
    <GlassCard ref={ref} style={{ padding: '16px 18px' }}>
      <div className="vd-label">RECENT ACTIVITY</div>
      <div className="vd-activity-list" style={expanded ? { maxHeight: 380 } : undefined}>
        {display.length === 0 ? (
          <p className="vd-empty-line">No recent activity.</p>
        ) : (
          display.map((log, i) => (
            <div key={`${log.action}-${log.time}-${i}`} className="vd-activity-row">
              <span className={clsx('vd-activity-dot', dotColor(log.action, log.isSuccess))} />
              <span className="vd-activity-time">{relativeTime(log.time)}</span>
              <span className="vd-activity-text">{log.action}</span>
            </div>
          ))
        )}
      </div>
    </GlassCard>
  );
});

export default RecentActivity;
