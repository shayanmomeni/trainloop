// Parse free-text rest ("2-3min", "60-90s", "45s", "2 min", "90 sec") into
// seconds. The UPPER bound wins (ADR-06). Returns null when unparseable so the
// importer can name the offending exercise.

const UNIT_SEC: Record<string, number> = {
  s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
  m: 60, min: 60, mins: 60, minute: 60, minutes: 60,
};

export function parseRestSeconds(text: string): number | null {
  if (typeof text !== 'string') return null;
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return null;
  // Zero rest is legitimate (superset partner, "none", "0s").
  if (/^(0+(\s*[a-z]+)?|none|no rest)$/.test(t)) return 0;
  // "2-3min", "2–3 min", "60 to 90s", "1.5min", "90s", "2 min"
  const m = /^(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?))?\s*([a-z]+)\.?$/.exec(t);
  if (!m) return null;
  const hi = parseFloat((m[2] ?? m[1] ?? '').replace(',', '.'));
  const unit = UNIT_SEC[m[3] ?? ''];
  if (!unit || !Number.isFinite(hi) || hi < 0) return null;
  return Math.round(hi * unit);
}

export function formatRest(sec: number): string {
  if (sec <= 0) return 'none';
  if (sec % 60 === 0) return `${sec / 60} min`;
  if (sec > 90) return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} min`;
  return `${sec} s`;
}
