// Slice 2 (backup) + slice 9 (full settings). Theme toggle lives here from slice 1.
import { updateSettings, useStore } from '@/data/store';
import type { ThemeChoice } from '@/domain/types';

export function SettingsScreen() {
  const s = useStore();
  return (
    <div className="col gap-3">
      <h1 className="hdr-title">Settings</h1>
      <div className="card card-pad">
        <div className="setting-row">
          <div><div className="t">Theme</div><div className="d">Slate (dark) is the default. Chalk is the light variant.</div></div>
          <div className="seg" role="radiogroup" aria-label="Theme">
            {(['slate', 'chalk', 'system'] as ThemeChoice[]).map(t => (
              <button key={t} className={s.settings.theme === t ? 'active' : ''} onClick={() => void updateSettings({ theme: t })} role="radio" aria-checked={s.settings.theme === t}>
                {t === 'slate' ? 'Dark' : t === 'chalk' ? 'Light' : 'Auto'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="card empty">Backup, import and the danger zone arrive in slice 2.</div>
    </div>
  );
}
