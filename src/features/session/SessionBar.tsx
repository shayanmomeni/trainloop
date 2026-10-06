import { useEffect, useState } from 'react';
import { formatDuration } from '@/domain/dates';
import { Icon } from '@/ui/Icon';
import type { RestState } from './useRestTimer';

export function SessionBar({ done, target, startedAt, rest, onRestAdd, onRestSkip, onFinish }: {
  done: number; target: number; startedAt: number; rest: RestState; onRestAdd: (sec: number) => void; onRestSkip: () => void; onFinish: () => void;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const pct = target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0;
  return (
    <div className="session-bar">
      <div className="session-bar-inner">
        {rest.active ? (
          <div className={`timer-pill${rest.remainingSec === 0 ? ' over' : ''}`} aria-live="polite">
            <Icon name="clock" size={16} />
            <span className="mono">{rest.remainingSec > 0 ? formatDuration(rest.remainingSec * 1000) : `+${formatDuration(rest.overSec * 1000)}`}</span>
            <button className="tp-btn" onClick={() => onRestAdd(30)} aria-label="Add 30 seconds">+30</button>
            <button className="tp-btn" onClick={onRestSkip} aria-label="Skip rest"><Icon name="x" size={14} /></button>
          </div>
        ) : (
          <div className="flex-1">
            <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{done} of {target} sets</span>
              <span className="mono tiny faint">{formatDuration(now - startedAt)}</span>
            </div>
            <div className="progress-track" style={{ marginTop: 6 }}><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
          </div>
        )}
        {rest.active && <div className="flex-1 tiny faint" style={{ textAlign: 'right' }}>{done}/{target} · {formatDuration(now - startedAt)}</div>}
        <button className="btn-finish" onClick={onFinish}>Finish</button>
      </div>
    </div>
  );
}
