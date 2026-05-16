// Hand-rolled SVG line chart. No external deps. Used by Measurements and
// Stats. Each datum is { x, y } where x is a date string ("YYYY-MM-DD") or
// timestamp and y is numeric. The svg stretches to the parent's width.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};

  function toMs(x) {
    if (typeof x === 'number') return x;
    const t = new Date(x).getTime();
    return Number.isNaN(t) ? 0 : t;
  }

  function fmt(n, decimals) {
    if (n == null || !Number.isFinite(n)) return '—';
    return decimals != null ? n.toFixed(decimals) : String(n);
  }

  function LineChart({
    data,
    height = 110,
    color = 'var(--accent)',
    fillColor,
    unit = '',
    decimals,
    emptyMessage = 'Not enough data yet — log at least two entries.',
  }) {
    if (!data || data.length === 0) {
      return <div style={{ padding: 14, fontSize: 12, color: 'var(--mute)', textAlign: 'center' }}>{emptyMessage}</div>;
    }
    if (data.length === 1) {
      const only = data[0];
      return (
        <div style={{ padding: 14, fontSize: 12, color: 'var(--mute)', textAlign: 'center' }}>
          One entry so far: <span style={{ color: 'var(--text)', fontWeight: 700 }}>{fmt(only.y, decimals)}{unit}</span>. Log another to see a trend.
        </div>
      );
    }

    const sorted = data.slice().sort((a, b) => toMs(a.x) - toMs(b.x));
    const xs = sorted.map(d => toMs(d.x));
    const ys = sorted.map(d => d.y);
    const xMin = Math.min(...xs), xMax = Math.max(...xs);
    const yMin = Math.min(...ys), yMax = Math.max(...ys);
    const yRange = yMax - yMin;
    const yPad = yRange === 0 ? Math.max(1, Math.abs(yMax) * 0.05) : yRange * 0.15;
    const yLo = yMin - yPad;
    const yHi = yMax + yPad;
    const ySpan = yHi - yLo || 1;

    const w = 600;
    const h = height;
    const pad = { top: 16, right: 16, bottom: 18, left: 38 };
    const innerW = w - pad.left - pad.right;
    const innerH = h - pad.top - pad.bottom;

    const sx = (x) => pad.left + (xMax === xMin ? innerW / 2 : ((x - xMin) / (xMax - xMin)) * innerW);
    const sy = (y) => pad.top + (1 - (y - yLo) / ySpan) * innerH;

    const points = sorted.map((d, i) => `${sx(xs[i])},${sy(d.y)}`).join(' ');
    const areaPath = `M ${sx(xs[0])},${sy(yLo)} L ${sorted.map((d, i) => `${sx(xs[i])},${sy(d.y)}`).join(' L ')} L ${sx(xs[xs.length - 1])},${sy(yLo)} Z`;

    return (
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: 'block' }}>
        {fillColor && <path d={areaPath} fill={fillColor} stroke="none" />}
        <polyline points={points} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
        {sorted.map((d, i) => (
          <circle key={i} cx={sx(xs[i])} cy={sy(d.y)} r={i === sorted.length - 1 ? 3.5 : 2} fill={color} />
        ))}
        <text x={pad.left - 4} y={sy(yMax) + 3} fill="var(--mute)" fontSize="10" textAnchor="end" fontFamily="ui-monospace,Menlo,monospace">{fmt(yMax, decimals)}{unit}</text>
        <text x={pad.left - 4} y={sy(yMin) + 3} fill="var(--mute)" fontSize="10" textAnchor="end" fontFamily="ui-monospace,Menlo,monospace">{fmt(yMin, decimals)}{unit}</text>
      </svg>
    );
  }

  // Tiny bar chart for categorical data — used by Stats effort distribution.
  function BarRow({ label, value, max, color = 'var(--accent)', suffix = '' }) {
    const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
    return (
      <div className="col gap-1" style={{ paddingBottom: 4 }}>
        <div className="row between" style={{ fontSize: 11 }}>
          <span style={{ color: 'var(--dim)' }}>{label}</span>
          <span className="mono" style={{ color: 'var(--text)' }}>{value}{suffix}</span>
        </div>
        <div style={{ height: 6, background: 'var(--card)', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 0.25s ease' }} />
        </div>
      </div>
    );
  }

  window.TL.components.LineChart = LineChart;
  window.TL.components.BarRow = BarRow;
})();
