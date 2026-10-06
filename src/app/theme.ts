// Theme application (ADR-02). The Settings record is the source of truth; the
// localStorage mirror only exists for the pre-paint bootstrap in index.html.
import type { ThemeChoice } from '@/domain/types';

const META_COLORS: Record<'slate' | 'chalk', string> = { slate: '#1A1F29', chalk: '#ECEAE3' };
let mq: MediaQueryList | null = null;
let current: ThemeChoice = 'slate';

function resolve(choice: ThemeChoice): 'slate' | 'chalk' {
  if (choice !== 'system') return choice;
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches ? 'chalk' : 'slate';
}

function paint(): void {
  const t = resolve(current);
  document.documentElement.setAttribute('data-theme', t);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[t]);
}

export function applyTheme(choice: ThemeChoice): void {
  current = choice;
  try { localStorage.setItem('tl-theme', choice); } catch { /* private mode */ }
  if (!mq && typeof matchMedia === 'function') {
    mq = matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', () => { if (current === 'system') paint(); });
  }
  paint();
}
