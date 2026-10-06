import { useState } from 'react';
import { BodyScreen } from './BodyScreen';
import { ExercisesScreen } from './ExercisesScreen';
import { WeekScreen } from './WeekScreen';

type Seg = 'exercises' | 'week' | 'body';

export function HistoryScreen() {
  const [seg, setSeg] = useState<Seg>(() => {
    try { return (sessionStorage.getItem('tl-history-seg') as Seg) || 'exercises'; } catch { return 'exercises'; }
  });
  const pick = (s: Seg) => { setSeg(s); try { sessionStorage.setItem('tl-history-seg', s); } catch { /* ignore */ } };
  return (
    <div className="col gap-3">
      <div className="row between">
        <h1 className="hdr-title">History</h1>
        <div className="seg" role="tablist">
          {(['exercises', 'week', 'body'] as Seg[]).map(s => (
            <button key={s} role="tab" aria-selected={seg === s} className={seg === s ? 'active' : ''} onClick={() => pick(s)}>
              {s === 'exercises' ? 'Exercises' : s === 'week' ? 'Week' : 'Body'}
            </button>
          ))}
        </div>
      </div>
      {seg === 'exercises' && <ExercisesScreen />}
      {seg === 'week' && <WeekScreen />}
      {seg === 'body' && <BodyScreen />}
    </div>
  );
}
