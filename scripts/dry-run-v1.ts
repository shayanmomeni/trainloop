// Dry-run the v1→v2 migration on a real v1 export file, on the PC, writing nothing.
//   npm run dryrun -- path/to/trainloop-v1-backup.json
// Prints the same report the migration screen shows, plus every warning.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { formatReport, planMigration, type V1Data } from '../src/data/migrations/v1-to-v2';

const file = process.argv[2];
if (!file) { console.error('usage: npm run dryrun -- <v1-export.json>   (or --sample for the synthetic fixture)'); process.exit(2); }
let text: string;
if (file === '--sample') {
  const { makeV1Sample } = await import('../src/data/migrations/fixtures/v1-sample');
  text = JSON.stringify(makeV1Sample());
} else {
  text = readFileSync(resolve(file), 'utf8');
}
const v1 = JSON.parse(text) as V1Data;
const plan = planMigration(v1, { now: Date.now(), source: file, bytes: text.length });
console.log(formatReport(plan.report));
console.log('');
console.log(`exercises per program:`);
for (const p of plan.programs) {
  const n = Object.values(p.days).reduce((k, d) => k + (d?.exercises.length ?? 0), 0);
  console.log(`  ${p.name}: ${n} exercises, ${Object.keys(p.days).length} days${p.active ? ' (active)' : ''}`);
}
const stubs = plan.sessions.flatMap(s => s.exercises.filter(e => !e.snapshot.code && !e.swappedFrom && !e.addedInSession).map(e => `${s.date} ${e.exerciseId}`));
console.log(`stub snapshots (no definition found): ${stubs.length}${stubs.length ? '\n  ' + stubs.join('\n  ') : ''}`);
process.exit(plan.report.checks.setsMatch ? 0 : 1);
