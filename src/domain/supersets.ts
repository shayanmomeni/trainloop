// Superset pairing from the v7 "SS-A " / "SS-B " name prefixes (ADR-06).
// Consecutive A then B become one group. An unpaired prefix is reported as a
// warning and the exercise is treated as a normal single.

export interface PrefixParse { role: 'A' | 'B' | null; name: string }

export function parseSupersetPrefix(rawName: string): PrefixParse {
  const m = /^\s*SS-([AB])\s+(.*)$/i.exec(rawName);
  if (!m) return { role: null, name: rawName.trim() };
  return { role: (m[1] ?? 'A').toUpperCase() as 'A' | 'B', name: (m[2] ?? '').trim() };
}

export interface PairInput { index: number; role: 'A' | 'B' | null; explicitGroup?: string | null }
export interface PairResult { groups: Map<number, { id: string; role: 'A' | 'B' }>; warnings: string[] }

/**
 * Assign superset group ids per exercise index. `explicitGroup` (v8) wins over
 * prefixes. Returns a map index → {id, role} for paired exercises only.
 */
export function pairSupersets(items: PairInput[], dayCode: string): PairResult {
  const groups = new Map<number, { id: string; role: 'A' | 'B' }>();
  const warnings: string[] = [];

  // v8 explicit groups: first member is A, second is B, more than two is an error-level warning.
  const byExplicit = new Map<string, number[]>();
  for (const it of items) {
    if (it.explicitGroup) byExplicit.set(it.explicitGroup, [...(byExplicit.get(it.explicitGroup) ?? []), it.index]);
  }
  for (const [gid, idxs] of byExplicit) {
    if (idxs.length !== 2) { warnings.push(`superset "${gid}" has ${idxs.length} members (expected 2)`); continue; }
    groups.set(idxs[0]!, { id: gid, role: 'A' });
    groups.set(idxs[1]!, { id: gid, role: 'B' });
  }

  // Prefix pairing: consecutive A then B.
  let n = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i]!;
    if (groups.has(it.index) || it.role === null) continue;
    const next = items[i + 1];
    if (it.role === 'A' && next && next.role === 'B' && !groups.has(next.index)) {
      n += 1;
      const id = `${dayCode}-ss${n}`;
      groups.set(it.index, { id, role: 'A' });
      groups.set(next.index, { id, role: 'B' });
      i += 1;
    } else {
      warnings.push(`exercise #${it.index + 1} has an unpaired SS-${it.role} prefix; treated as a single`);
    }
  }
  return { groups, warnings };
}

/** Group a day's exercises for display: singles and [A, B] pairs, in order. */
export function groupForDisplay<T extends { superset: string | null }>(exs: T[]): T[][] {
  const out: T[][] = [];
  const seen = new Set<number>();
  for (let i = 0; i < exs.length; i++) {
    if (seen.has(i)) continue;
    const ex = exs[i]!;
    if (ex.superset) {
      const j = exs.findIndex((e, k) => k > i && e.superset === ex.superset);
      if (j !== -1) { seen.add(j); out.push([ex, exs[j]!]); continue; }
    }
    out.push([ex]);
  }
  return out;
}
