// End-of-rest beep via Web Audio (ADR-14). iOS only allows audio after a user
// gesture, so `unlockAudio` is called from the first pointerdown; it resumes
// the context and plays a silent buffer. The beep itself only sounds while
// the page is in the foreground — iOS suspends the context in the background.
let ctx: AudioContext | null = null;
let unlocked = false;

export function unlockAudio(): void {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    if (!unlocked) {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf; src.connect(ctx.destination); src.start(0);
      unlocked = true;
    }
  } catch { /* no audio */ }
}

export function beep(pattern: number[] = [0, 0.18, 0.36], freq = 880, dur = 0.14): void {
  try {
    if (!ctx) unlockAudio();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + 0.01;
    for (const offset of pattern) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + offset);
      gain.gain.exponentialRampToValueAtTime(0.5, t0 + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0 + offset); osc.stop(t0 + offset + dur + 0.02);
    }
  } catch { /* ignore */ }
}

export function installAudioUnlock(): void {
  const once = () => { unlockAudio(); window.removeEventListener('pointerdown', once); window.removeEventListener('keydown', once); };
  window.addEventListener('pointerdown', once, { passive: true });
  window.addEventListener('keydown', once);
}
