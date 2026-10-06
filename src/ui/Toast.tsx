import { useEffect, useRef, useState } from 'react';
import type { ToastDetail } from './toastBus';

export function Toast({ aboveBar }: { aboveBar: boolean }) {
  const [msg, setMsg] = useState<ToastDetail | null>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<ToastDetail>).detail;
      setMsg(d);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setMsg(null), d.ms ?? (d.action ? 6000 : 1900));
    };
    window.addEventListener('tl-toast', on);
    return () => { window.removeEventListener('tl-toast', on); if (timer.current) window.clearTimeout(timer.current); };
  }, []);
  return (
    <div className={`toast${aboveBar ? ' above-bar' : ''}${msg ? ' show' : ''}${msg?.action ? ' action' : ''}`} aria-live="polite">
      <span className="tick">✓</span>
      <span>{msg?.text ?? ''}</span>
      {msg?.action && <button onClick={() => { msg.action?.onClick(); setMsg(null); }}>{msg.action.label}</button>}
    </div>
  );
}
