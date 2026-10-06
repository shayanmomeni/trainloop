// NumberStepper + EffortButtons — reused everywhere.
//
// NumberStepper API:
//   value, onChange, min, big                — same as before
//   step                                     — fine step (default 2.5)
//   coarseStep                               — long-press auto-repeat step (optional)
//   decimals                                 — display precision (default 2)
//   editable                                 — tap value to type a new number
//
// Long-press behavior (when coarseStep is set): hold a +/− button for >300ms to
// switch into coarse mode (auto-repeats every 150ms). Release before 300ms gives
// a single fine step. Release ends both modes.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useRef, useEffect } = React;
  const { Icon } = window.TL.components;
  const { EFFORT_LEVELS } = window.TL;

  const LONG_PRESS_MS = 300;
  const COARSE_REPEAT_MS = 150;

  function applyStep(value, dir, step, min, decimals) {
    const raw = value + dir * step;
    const clamped = Math.max(min, raw);
    return +clamped.toFixed(decimals);
  }

  function NumberStepper({
    value, onChange,
    step = 2.5,
    coarseStep,
    min = 0,
    decimals = 2,
    editable = false,
    big = false,
  }) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState('');

    // Refs for the long-press machinery. We track the latest value via ref so
    // the coarse-interval callback isn't stuck reading a stale closure.
    const latestValue = useRef(value);
    useEffect(() => { latestValue.current = value; }, [value]);
    const pressTimer = useRef(null);
    const repeatInterval = useRef(null);
    const inCoarse = useRef(false);

    const clearTimers = () => {
      if (pressTimer.current) { clearTimeout(pressTimer.current); pressTimer.current = null; }
      if (repeatInterval.current) { clearInterval(repeatInterval.current); repeatInterval.current = null; }
    };
    useEffect(() => clearTimers, []);

    const startPress = (dir) => (e) => {
      e.preventDefault();
      clearTimers();
      inCoarse.current = false;
      if (!coarseStep) return; // no long-press configured — handled fully on release
      pressTimer.current = setTimeout(() => {
        inCoarse.current = true;
        const next = applyStep(latestValue.current, dir, coarseStep, min, decimals);
        latestValue.current = next;
        onChange(next);
        repeatInterval.current = setInterval(() => {
          const n = applyStep(latestValue.current, dir, coarseStep, min, decimals);
          latestValue.current = n;
          onChange(n);
        }, COARSE_REPEAT_MS);
      }, LONG_PRESS_MS);
    };

    const endPress = (dir) => () => {
      const wasCoarse = inCoarse.current;
      clearTimers();
      inCoarse.current = false;
      if (!wasCoarse) {
        // released before threshold (or no coarseStep at all) → single fine step
        onChange(applyStep(latestValue.current, dir, step, min, decimals));
      }
    };

    const cancelPress = () => {
      clearTimers();
      inCoarse.current = false;
    };

    const beginEdit = () => {
      setDraft(String(value));
      setEditing(true);
    };

    const commitDraft = () => {
      const trimmed = (draft || '').trim().replace(',', '.');
      const n = parseFloat(trimmed);
      if (!Number.isNaN(n) && Number.isFinite(n)) {
        const clamped = Math.max(min, n);
        onChange(+clamped.toFixed(decimals));
      }
      setEditing(false);
    };

    const decBtn = (
      <button
        type="button"
        className="stepper-btn"
        onPointerDown={startPress(-1)}
        onPointerUp={endPress(-1)}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
      ><Icon name="minus" size={18} /></button>
    );

    const incBtn = (
      <button
        type="button"
        className="stepper-btn"
        onPointerDown={startPress(+1)}
        onPointerUp={endPress(+1)}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
      ><Icon name="plus" size={18} /></button>
    );

    const valCls = `stepper-val${big ? ' big' : ''}${editable ? ' tappable' : ''}`;

    let valEl;
    if (editable && editing) {
      valEl = (
        <input
          autoFocus
          type="text"
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          enterKeyHint="done"
          className={`${valCls} editing`}
          value={draft}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commitDraft(); }
            else if (e.key === 'Escape') setEditing(false);
          }}
        />
      );
    } else if (editable) {
      valEl = <button type="button" className={valCls} onClick={beginEdit}>{value}</button>;
    } else {
      valEl = <div className={valCls}>{value}</div>;
    }

    return (
      <div className="stepper">
        {decBtn}
        {valEl}
        {incBtn}
      </div>
    );
  }

  // useLongPress — fire a callback when a pointer is held on an element for
  // `ms` milliseconds. Returns a `bind` object to spread onto the target. Inner
  // controls that should NOT trigger the long-press must stop propagation on
  // their pointerDown. Moving the pointer >10px cancels the press — that's a
  // scroll, not a press (browsers don't always fire pointercancel before the
  // timer elapses during a slow drag).
  const MOVE_CANCEL_PX = 10;
  function useLongPress(callback, ms = 500) {
    const timer = useRef(null);
    const origin = useRef(null);
    const start = (e) => {
      // Only respond to primary button / touch, ignore right-click etc.
      if (e.button !== undefined && e.button !== 0) return;
      if (timer.current) clearTimeout(timer.current);
      origin.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => { timer.current = null; callback(e); }, ms);
    };
    const cancel = () => {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      origin.current = null;
    };
    const move = (e) => {
      if (!timer.current || !origin.current) return;
      const dx = e.clientX - origin.current.x;
      const dy = e.clientY - origin.current.y;
      if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) cancel();
    };
    useEffect(() => cancel, []);
    return {
      bind: {
        onPointerDown: start,
        onPointerMove: move,
        onPointerUp: cancel,
        onPointerLeave: cancel,
        onPointerCancel: cancel,
      },
    };
  }

  function EffortButtons({ value, onChange }) {
    return (
      <div className="effort-grid">
        {EFFORT_LEVELS.map(e => {
          const active = value === e.id;
          const cls = `effort-btn effort-${e.cls}${active ? ' active' : ''}`;
          return (
            <button key={e.id} onClick={() => onChange(e.id)} className={cls}>
              {e.label}
            </button>
          );
        })}
      </div>
    );
  }

  // Toast — saved-set feedback pill (§1.4). Fire-and-forget from anywhere via
  // window.TL.toast('Set 2 logged · 52.5 kg × 10'); also ticks the haptics.
  // Event-based so deep components don't need a context just for feedback.
  // `aboveSessionBar` lifts it to clear the session bar; otherwise it sits
  // just above the tab bar. Either way it's anchored to the bottom UI stack
  // and never floats up over the effort buttons (§2.4).
  function Toast({ aboveSessionBar = false }) {
    const [msg, setMsg] = useState(null);
    const timer = useRef(null);
    useEffect(() => {
      const onToast = (e) => {
        setMsg(e.detail);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setMsg(null), 1900);
      };
      window.addEventListener('tl-toast', onToast);
      return () => { window.removeEventListener('tl-toast', onToast); clearTimeout(timer.current); };
    }, []);
    return (
      <div className={`toast${aboveSessionBar ? ' toast-above-bar' : ''}${msg ? ' show' : ''}`} aria-live="polite">
        <span className="toast-check">✓</span>
        <span>{msg || ''}</span>
      </div>
    );
  }

  window.TL.toast = (text) => {
    try { navigator.vibrate?.(10); } catch {}
    window.dispatchEvent(new CustomEvent('tl-toast', { detail: text }));
  };

  window.TL.components.NumberStepper = NumberStepper;
  window.TL.components.EffortButtons = EffortButtons;
  window.TL.components.useLongPress = useLongPress;
  window.TL.components.Toast = Toast;
})();
