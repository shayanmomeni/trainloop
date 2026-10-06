import { useEffect, useState } from 'react';
import { setTab, useStore, type Tab } from '@/data/store';
import { Icon } from '@/ui/Icon';
import { Toast } from '@/ui/Toast';
import { TrainScreen, useSessionBarVisible } from '@/features/session/TrainScreen';
import { ProgramsScreen } from '@/features/programs/ProgramsScreen';
import { HistoryScreen } from '@/features/history/HistoryScreen';
import { ReportScreen } from '@/features/report/ReportScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { MigrationScreen } from '@/features/settings/MigrationScreen';
import { LockScreen, isUnlocked } from '@/features/settings/LockScreen';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'train', label: 'Train', icon: 'activity' },
  { id: 'programs', label: 'Programs', icon: 'list' },
  { id: 'history', label: 'History', icon: 'barChart' },
  { id: 'report', label: 'Report', icon: 'fileText' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export function App() {
  const s = useStore();
  const barVisible = useSessionBarVisible();
  const [unlocked, setUnlocked] = useState(false);

  // Restore the tab from the hash (back-swipe safe) once on load.
  useEffect(() => {
    const apply = () => {
      const h = location.hash.replace('#', '') as Tab;
      if (TABS.some(t => t.id === h)) setTab(h);
    };
    apply();
    window.addEventListener('hashchange', apply);
    return () => window.removeEventListener('hashchange', apply);
  }, []);

  if (!s.ready) return <div className="gate"><div className="faint">Loading…</div></div>;
  if (s.bootError) {
    return (
      <div className="gate"><div className="card card-pad col gap-2" style={{ maxWidth: 380 }}>
        <h2>Could not open storage</h2>
        <div className="dim small">{s.bootError}</div>
        <div className="faint tiny">Private browsing or a blocked IndexedDB prevents Trainloop from saving. Open it in a normal Safari tab or the installed app.</div>
      </div></div>
    );
  }
  if (s.migrationPending) return <MigrationScreen />;
  if (!unlocked && !isUnlocked(s.settings.pin)) return <LockScreen onUnlock={() => setUnlocked(true)} />;

  return (
    <div className="app">
      <div className="container">
        {s.tab === 'train' && <TrainScreen />}
        {s.tab === 'programs' && <ProgramsScreen />}
        {s.tab === 'history' && <HistoryScreen />}
        {s.tab === 'report' && <ReportScreen />}
        {s.tab === 'settings' && <SettingsScreen />}
      </div>

      <nav className="tabbar" aria-label="Main">
        <div className="tabbar-inner">
          {TABS.map(t => (
            <button key={t.id} className={`tab-btn${s.tab === t.id ? ' active' : ''}`} onClick={() => setTab(t.id)} aria-current={s.tab === t.id ? 'page' : undefined}>
              <Icon name={t.icon} size={22} />
              <span className="lbl">{t.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <Toast aboveBar={barVisible} />
    </div>
  );
}
