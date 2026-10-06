// Shown on the Train tab when the last backup is old relative to logged work.
import { setTab, useStore } from '@/data/store';

const DAY = 86400000;

export function BackupReminder() {
  const s = useStore();
  const last = s.meta?.lastBackupAt ?? null;
  const sinceBackup = s.sessions.filter(x => !last || x.startedAt > last).length;
  const ageDays = last ? Math.floor((Date.now() - last) / DAY) : null;
  const due = (last === null && s.sessions.length >= 3) || (ageDays !== null && ageDays >= 14 && sinceBackup >= 1);
  if (!due) return null;
  return (
    <div className="banner banner-warning row gap-2" style={{ alignItems: 'center' }}>
      <span className="flex-1 tiny">{last ? `Last backup ${ageDays} days ago` : 'No backup yet'} · {sinceBackup} session{sinceBackup === 1 ? '' : 's'} not backed up.</span>
      <button className="btn btn-dark btn-sm" onClick={() => setTab('settings')}>Back up</button>
    </div>
  );
}
