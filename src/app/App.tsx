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
import { FEATURES } from './firstRun';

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

  // Boot skeleton keeps the same geometry as the loaded shell (title row + tab bar) → no layout shift.
  if (!s.ready) {
    return (
      <div className="app">
        <main className="container"><h1 className="hdr-title" aria-busy="true">Train</h1></main>
        <TabBar active="train" onPick={() => undefined} />
      </div>
    );
  }
  if (s.bootError) {
    return (
      <div className="gate"><div className="card card-pad col gap-2" style={{ maxWidth: 380 }}>
        <h2>Could not open storage</h2>
        <div className="dim small">{s.bootError}</div>
        <div className="faint tiny">Private browsing or a blocked IndexedDB prevents Trainloop from saving. Open it in a normal Safari tab or the installed app.</div>
      </div></div>
    );
  }
  if (FEATURES.v1Migration && s.migrationPending) return <MigrationScreen />;
  if (!unlocked && !isUnlocked(s.settings.pin)) return <LockScreen onUnlock={() => setUnlocked(true)} />;

  return (
    <div className="app">
      <main className="container">
        {s.tab === 'train' && <TrainScreen />}
        {s.tab === 'programs' && <ProgramsScreen />}
        {s.tab === 'history' && <HistoryScreen />}
        {s.tab === 'report' && <ReportScreen />}
        {s.tab === 'settings' && <SettingsScreen />}
      </main>

      <TabBar active={s.tab} onPick={setTab} />

      <Toast aboveBar={barVisible} />
    </div>
  );
}

function TabBar({ active, onPick }: { active: Tab; onPick: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="tabbar-inner">
        {TABS.map(t => (
          <button key={t.id} className={`tab-btn${active === t.id ? ' active' : ''}`} onClick={() => onPick(t.id)} aria-current={active === t.id ? 'page' : undefined}>
            <Icon name={t.icon} size={22} />
            <span className="lbl">{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
