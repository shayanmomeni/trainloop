// Hand-rolled SVG line chart (ported from v1 Charts.js). Data is {x: ISO date, y}.
import { parseISODate } from '@/domain/dates';

export interface Point { x: string; y: number }

function fmt(n: number, decimals: number): string { return decimals > 0 ? n.toFixed(decimals) : String(Math.round(n)); }

export function LineChart({ data, height = 120, color = 'var(--accent)', fill = true, unit = '', decimals = 1, referenceLines = [], emptyMessage = 'Not enough data yet — log at least two entries.' }: {
  data: Point[]; height?: number; color?: string; fill?: boolean; unit?: string; decimals?: number;
  referenceLines?: { y: number; label?: string; color?: string }[]; emptyMessage?: string;
}) {
  if (data.length === 0) return <div className="empty" style={{ padding: 14 }}>{emptyMessage}</div>;
  if (data.length === 1) {
    return <div className="empty" style={{ padding: 14 }}>One entry so far: <b style={{ color: 'var(--text)' }}>{fmt(data[0]!.y, decimals)}{unit}</b>. Log another to see a trend.</div>;
  }
  const sorted = data.slice().sort((a, b) => a.x.localeCompare(b.x));
  const xs = sorted.map(d => parseISODate(d.x).getTime());
  const ys = sorted.map(d => d.y);
  const allY = ys.concat(referenceLines.map(r => r.y));
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const yMin = Math.min(...allY), yMax = Math.max(...allY);
  const pad = (yMax - yMin) === 0 ? Math.max(1, Math.abs(yMax) * 0.05) : (yMax - yMin) * 0.15;
  const yLo = yMin - pad, yHi = yMax + pad, span = yHi - yLo || 1;
  const w = 600, h = height;
  const m = { top: 14, right: 14, bottom: 18, left: 44 };
  const iw = w - m.left - m.right, ih = h - m.top - m.bottom;
  const sx = (x: number) => m.left + (xMax === xMin ? iw / 2 : ((x - xMin) / (xMax - xMin)) * iw);
  const sy = (y: number) => m.top + (1 - (y - yLo) / span) * ih;
  const pts = sorted.map((d, i) => `${sx(xs[i]!)},${sy(d.y)}`);
  const area = `M ${sx(xs[0]!)},${sy(yLo)} L ${pts.join(' L ')} L ${sx(xs[xs.length - 1]!)},${sy(yLo)} Z`;
  const mono = 'ui-monospace, Menlo, monospace';
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: 'block' }} role="img" aria-label="Line chart">
      {fill && <path d={area} fill={color} opacity="0.08" stroke="none" />}
      {referenceLines.map((r, i) => (
        <g key={i}>
          <line x1={m.left} x2={w - m.right} y1={sy(r.y)} y2={sy(r.y)} stroke={r.color ?? 'var(--text-faint)'} strokeDasharray="4 4" strokeWidth="1" opacity="0.8" />
          {r.label && <text x={w - m.right - 4} y={sy(r.y) - 4} fill={r.color ?? 'var(--text-faint)'} fontSize="10" textAnchor="end" fontFamily={mono}>{r.label}</text>}
        </g>
      ))}
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {sorted.map((d, i) => <circle key={i} cx={sx(xs[i]!)} cy={sy(d.y)} r={i === sorted.length - 1 ? 3.5 : 2} fill={color} />)}
      <text x={m.left - 4} y={sy(yMax) + 3} fill="var(--text-faint)" fontSize="10" textAnchor="end" fontFamily={mono}>{fmt(yMax, decimals)}{unit}</text>
      <text x={m.left - 4} y={sy(yMin) + 3} fill="var(--text-faint)" fontSize="10" textAnchor="end" fontFamily={mono}>{fmt(yMin, decimals)}{unit}</text>
      <text x={m.left} y={h - 4} fill="var(--text-faint)" fontSize="10" fontFamily={mono}>{sorted[0]!.x.slice(5)}</text>
      <text x={w - m.right} y={h - 4} fill="var(--text-faint)" fontSize="10" textAnchor="end" fontFamily={mono}>{sorted[sorted.length - 1]!.x.slice(5)}</text>
    </svg>
  );
}
