// Export tab: text-summary or full-JSON export, copy-to-clipboard.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState } = React;
  const { Icon } = window.TL.components;
  const { PROGRAM } = window.TL;
  const { isoDate, formatWeight } = window.TL.utils;
  const { getProgramDaysById } = window.TL.blocks;

  function ExportTab({ data }) {
    const [exportText, setExportText] = useState('');
    const [copied, setCopied] = useState(false);

    function generateJsonExport() {
      setExportText(JSON.stringify({ ...data, exportedAt: new Date().toISOString() }, null, 2));
    }

    async function copyToClipboard() {
      try {
        await navigator.clipboard.writeText(exportText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (e) {
        try {
          const ta = document.createElement('textarea');
          ta.value = exportText;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {}
      }
    }

    function generateTextSummary() {
      const sessions = Object.entries(data.sessions || {})
        .map(([k, v]) => v)
        .filter(Boolean)
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      const rests = Object.entries(data.restDays || {})
        .map(([k, v]) => ({ key: k, ...v }))
        .filter(Boolean)
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

      let txt = `SHAYAN — WEEKLY EXPORT (${isoDate()})\n${'='.repeat(50)}\n\n`;
      for (const s of sessions) {
        if (!s.exercises) continue;
        const program = getProgramDaysById(data, s.programRef)?.[s.day];
        const hasAny = s.exercises.some(ex => (ex.sets || []).some(set => set));
        if (!hasAny && !s.garmin) continue;
        txt += `${s.date} (${s.day?.toUpperCase()})\n`;
        s.exercises.forEach((ex, i) => {
          const def = program?.exercises?.[i];
          if (!def) return;
          const completedSets = (ex.sets || []).filter(set => set);
          if (completedSets.length === 0) return;
          txt += `  ${def.code} ${def.name}: `;
          completedSets.forEach((set, si) => {
            if (si > 0) txt += ', ';
            const w = formatWeight(set, def.loadType);
            txt += `${w}×${set.reps}(${set.effort?.[0]?.toUpperCase() || '?'})`;
          });
          txt += '\n';
          const warmups = (ex.warmups || []).filter(w => w);
          if (warmups.length > 0) {
            txt += `    warm-ups: ${warmups.map(w => `${w.weight}×${w.reps}`).join(', ')}\n`;
          }
        });
        if (s.garmin) {
          txt += `  GARMIN: ${s.garmin.duration}min · avg HR ${s.garmin.avgHr} · max ${s.garmin.maxHr} · ${s.garmin.calories} kcal · recovery ${s.garmin.recoveryHr}hr\n`;
        }
        txt += '\n';
      }
      if (rests.length) {
        txt += `\nREST DAYS:\n${'-'.repeat(50)}\n`;
        rests.forEach(r => {
          const date = r.date || r.key?.split(':')[0] || '';
          txt += `${date}: ${r.activity}, ${r.duration}min, ${r.steps} steps, avg HR ${r.avgHr}, ${r.calories} kcal · home routine: ${r.homeRoutine ? 'YES' : 'no'}${r.notes ? ` · ${r.notes}` : ''}\n`;
        });
      }
      setExportText(txt);
    }

    return (
      <div className="col gap-3">
        <div className="card card-pad">
          <div style={{ fontWeight: 700, color: 'var(--text)', marginBottom: 4 }}>Export for Claude analysis</div>
          <div style={{ fontSize: 12, color: 'var(--dim)', marginBottom: 12 }}>Paste the result in our chat — I'll review progression, flag plateaus, suggest tweaks.</div>
          <div className="grid-2">
            <button onClick={generateTextSummary} className="btn btn-dark" style={{ padding: '12px', fontWeight: 800, fontSize: 12, letterSpacing: '0.1em' }}>TEXT SUMMARY</button>
            <button onClick={generateJsonExport} className="btn btn-dark" style={{ padding: '12px', fontWeight: 800, fontSize: 12, letterSpacing: '0.1em' }}>FULL JSON</button>
          </div>
        </div>

        {exportText && (
          <div className="card">
            <div className="row between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }}>
              <span style={{ fontWeight: 800, fontSize: 13, color: 'var(--text)' }}>Generated export</span>
              <button onClick={copyToClipboard} className="copy-btn">
                <Icon name="clipboard" size={12} />
                {copied ? 'COPIED' : 'COPY'}
              </button>
            </div>
            <pre className="export">{exportText}</pre>
          </div>
        )}
      </div>
    );
  }

  window.TL.components.ExportTab = ExportTab;
})();
