// Screen Wake Lock while a session is live (iOS 16.4+ in installed PWAs,
// Android Chrome). Silently no-op elsewhere. Re-acquired on visibility change
// because the OS releases it when the app goes to the background.
import { useEffect } from 'react';

type WakeLockSentinelLike = { release(): Promise<void>; addEventListener?: (t: string, f: () => void) => void };

export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const nav = navigator as Navigator & { wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> } };
    if (!nav.wakeLock) return;
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const acquire = async () => {
      try { sentinel = await nav.wakeLock!.request('screen'); if (cancelled) await sentinel.release(); }
      catch { /* denied or unsupported */ }
    };
    const onVis = () => { if (document.visibilityState === 'visible') void acquire(); };
    void acquire();
    document.addEventListener('visibilitychange', onVis);
    return () => { cancelled = true; document.removeEventListener('visibilitychange', onVis); void sentinel?.release(); };
  }, [active]);
}
