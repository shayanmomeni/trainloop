// Coach Report: pick a week → markdown → copy / download.
import { useMemo, useState } from 'react';
import { useStore } from '@/data/store';
import { buildCoachReport } from '@/domain/report';
import { isoDate, shiftISO, weekStartOf } from '@/domain/dates';
import { copyText, downloadText } from '@/ui/files';
import { Icon } from '@/ui/Icon';
import { toast } from '@/ui/toastBus';

export function ReportScreen() {
  const s = useStore();
  const thisWeek = weekStartOf(isoDate());
  const [weekStart, setWeekStart] = useState(thisWeek);
  const [generated, setGenerated] = useState<string | null>(null);

  const md = useMemo(() => buildCoachReport({
    weekStart, sessions: s.sessions, programs: s.programs, bodyweight: s.bodyweight, checkins: s.checkins, cardio: s.cardio, settings: s.settings, now: Date.now(),
  }), [weekStart, s.sessions, s.programs, s.bodyweight, s.checkins, s.cardio, s.settings]);

  const sessionsInWeek = s.sessions.filter(x => x.date >= weekStart && x.date <= shiftISO(weekStart, 6)).length;
  const checkin = s.checkins.some(c => c.weekStart === weekStart);
  const file = `coach-report-${weekStart}.md`;

  return (
    <div className="col gap-3">
      <h1 className="hdr-title">Report</h1>
      <div className="row between">
        <button className="btn-icon" onClick={() => { setWeekStart(shiftISO(weekStart, -7)); setGenerated(null); }} aria-label="Previous week"><Icon name="chevronLeft" size={16} /></button>
        <div style={{ textAlign: 'center' }}>
          <div className="bold">{weekStart === thisWeek ? 'This week' : `Week of ${weekStart}`}</div>
          <div className="tiny faint mono">{weekStart} → {shiftISO(weekStart, 6)}</div>
        </div>
        <button className="btn-icon" disabled={weekStart >= thisWeek} onClick={() => { setWeekStart(shiftISO(weekStart, 7)); setGenerated(null); }} aria-label="Next week"><Icon name="chevronRight" size={16} /></button>
      </div>

      <div className="card card-pad col gap-2">
        <div className="tiny faint">{sessionsInWeek} session{sessionsInWeek === 1 ? '' : 's'} · check-in {checkin ? 'filled' : 'missing'} · {s.bodyweight.filter(b => b.date >= weekStart && b.date <= shiftISO(weekStart, 6)).length} weigh-ins</div>
        {!checkin && <div className="banner banner-warning tiny">The weekly check-in is empty — fill it on History → Body before sending (sleep, HRV, fatigue, back pain, adherence).</div>}
        <button className="btn btn-primary btn-block" onClick={() => setGenerated(md)}><Icon name="fileText" size={18} /> Generate Coach Report</button>
      </div>

      {generated && (
        <div className="card">
          <div className="card-head">
            <span className="flex-1">{file}</span>
            <button className="btn btn-dark btn-sm" onClick={() => void copyText(generated).then(ok => toast(ok ? 'Copied to clipboard' : 'Copy failed — use Download'))}><Icon name="clipboard" size={14} /> Copy</button>
            <button className="btn btn-dark btn-sm" onClick={() => { downloadText(file, generated, 'text/markdown'); toast('Downloaded'); }}><Icon name="download" size={14} /> .md</button>
          </div>
          <pre className="report" style={{ maxHeight: '60vh' }}>{generated}</pre>
        </div>
      )}
    </div>
  );
}
