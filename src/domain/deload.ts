// Deload mode (ADR-15): sets ~50%, target RIR +2, loads unchanged.
export function deloadSets(sets: number): number {
  return Math.max(1, Math.ceil(sets * 0.5));
}

export function deloadTargetRir(targetRir: number): number {
  return targetRir + 2;
}

/** Days since the deload switch was turned on, for the "still on?" nudge. */
export function deloadAgeDays(since: string | null, today: string): number | null {
  if (!since) return null;
  const a = new Date(since + 'T00:00:00').getTime();
  const b = new Date(today + 'T00:00:00').getTime();
  return Math.floor((b - a) / 86400000);
}
