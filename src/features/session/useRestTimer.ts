// Rest timer (ADR-14): the session stores `restEndsAt` (epoch ms), so the
// countdown is always right after backgrounding. The end signal (beep +
// haptic + toast) fires once, either live or on the first tick after the app
// returns to the foreground.
import { useEffect, useRef, useState } from 'react';
import type { Session, Settings } from '@/domain/types';
import { beep } from '@/ui/sound';
import { haptic, toast } from '@/ui/toastBus';

export interface RestState { active: boolean; remainingSec: number; overSec: number; endsAt: number | null }

/** A rest that ended more than this long ago is stale: not shown, never signalled. */
export const STALE_REST_SEC = 600;

export function useRestTimer(session: Session | null, settings: Settings): RestState {
  const endsAt = session?.restEndsAt ?? null;
  const [now, setNow] = useState(Date.now());
  const fired = useRef<number | null>(null);

  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 500);
    const onVis = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, [endsAt]);

  useEffect(() => {
    if (!endsAt) { fired.current = null; return; }
    const over = (now - endsAt) / 1000;
    if (over >= 0 && over <= STALE_REST_SEC && fired.current !== endsAt) {
      fired.current = endsAt;
      if (settings.timer.sound) beep();
      if (settings.timer.vibrate) haptic(200);
      toast('Rest done — next set');
    }
    if (over > STALE_REST_SEC) fired.current = endsAt;   // too old: swallow silently
  }, [now, endsAt, settings.timer.sound, settings.timer.vibrate]);

  if (!endsAt) return { active: false, remainingSec: 0, overSec: 0, endsAt: null };
  const diff = Math.round((endsAt - now) / 1000);
  if (diff < -STALE_REST_SEC) return { active: false, remainingSec: 0, overSec: 0, endsAt: null };
  return { active: true, remainingSec: Math.max(0, diff), overSec: Math.max(0, -diff), endsAt };
}
