// Toast bus: fire-and-forget feedback from anywhere, plus a haptic tick where
// the platform supports it (Android; iOS Safari has no navigator.vibrate).
export interface ToastDetail { text: string; action?: { label: string; onClick: () => void }; ms?: number }

export function toast(text: string, opts: Omit<ToastDetail, 'text'> = {}): void {
  haptic(10);
  window.dispatchEvent(new CustomEvent<ToastDetail>('tl-toast', { detail: { text, ...opts } }));
}

export function haptic(ms = 10): void {
  try { navigator.vibrate?.(ms); } catch { /* unsupported */ }
}
