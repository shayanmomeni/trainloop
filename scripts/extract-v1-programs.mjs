// Recover the two v1 built-in programs as JSON fixtures (ADR-03).
//   - Beach Body Cut v3  : the programs.js before commit 5d19bef (8 Jul 2026)
//   - WAR MODE v4.1      : the programs.js at legacy/v1 (HEAD)
// Both files are plain IIFEs that assign window.TL.PROGRAM; we evaluate them
// with a stub window and serialise the result. Output is committed under
// src/data/migrations/fixtures/ and is what the migration embeds.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const outDir = resolve(root, 'src/data/migrations/fixtures');
mkdirSync(outDir, { recursive: true });

function evalProgram(source) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  return sandbox.window.TL.PROGRAM;
}

// `~1` not `^`: on Windows execSync runs through cmd.exe, where ^ is an escape char.
const v3Source = execSync('git show 5d19bef~1:src/data/programs.js', { cwd: root, encoding: 'utf8' });
const v41Source = readFileSync(resolve(root, 'legacy/v1/src/data/programs.js'), 'utf8');

const v3 = { name: 'Beach Body Cut v3', description: 'Recovered from v1 (programs.js before 2026-07-08).', days: evalProgram(v3Source) };
const v41 = { name: 'WAR MODE v4.1', description: 'Recovered from v1 (programs.js at cutover).', days: evalProgram(v41Source) };

writeFileSync(resolve(outDir, 'v1-program-beach-body-cut-v3.json'), JSON.stringify(v3, null, 2) + '\n');
writeFileSync(resolve(outDir, 'v1-program-war-mode-v4-1.json'), JSON.stringify(v41, null, 2) + '\n');
console.log('wrote fixtures:', Object.keys(v3.days).length, 'days (v3),', Object.keys(v41.days).length, 'days (v4.1)');
