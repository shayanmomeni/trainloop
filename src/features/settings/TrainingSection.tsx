// Deload switch (ADR-15) and rest-timer toggles.
import { updateSettings, useStore } from '@/data/store';
import { isoDate } from '@/domain/dates';
import { deloadAgeDays } from '@/domain/deload';

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`toggle${on ? ' on' : ''}`} onClick={() => onChange(!on)} role="switch" aria-checked={on} aria-label={label} />;
}

export function TrainingSection() {
  const s = useStore();
  const d = s.settings.deload;
  const age = deloadAgeDays(d.since, isoDate());
  return (
    <div className="card card-pad">
      <h3 style={{ marginBottom: 4 }}>Training</h3>
      <div className="setting-row">
        <div><div className="t">Deload this week</div><div className="d">New sessions get ~50 % of the sets and target RIR +2. Loads stay. {d.active && age !== null && `On since ${d.since} (${age} d).`}</div></div>
        <Toggle on={d.active} label="Deload" onChange={v => void updateSettings({ deload: { active: v, since: v ? isoDate() : null } })} />
      </div>
      <div className="setting-row">
        <div><div className="t">Rest timer starts automatically</div><div className="d">After every working set, using the exercise's rest.</div></div>
        <Toggle on={s.settings.timer.autoStart} label="Auto-start rest timer" onChange={v => void updateSettings({ timer: { ...s.settings.timer, autoStart: v } })} />
      </div>
      <div className="setting-row">
        <div><div className="t">Beep when rest ends</div><div className="d">Only while the app is open on screen (iOS limitation).</div></div>
        <Toggle on={s.settings.timer.sound} label="Timer sound" onChange={v => void updateSettings({ timer: { ...s.settings.timer, sound: v } })} />
      </div>
      <div className="setting-row">
        <div><div className="t">Vibrate</div><div className="d">Android only; iOS Safari has no vibration API.</div></div>
        <Toggle on={s.settings.timer.vibrate} label="Vibrate" onChange={v => void updateSettings({ timer: { ...s.settings.timer, vibrate: v } })} />
      </div>
    </div>
  );
}
