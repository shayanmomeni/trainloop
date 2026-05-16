// Lightweight password gate. Single hardcoded password (PASSWORD), stored
// in localStorage on success so subsequent loads skip this screen.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useRef } = React;
  const { AUTH_KEY, PASSWORD } = window.TL.storage;

  function PasswordGate({ onUnlock }) {
    const [value, setValue] = useState('');
    const [err, setErr] = useState('');
    const inputRef = useRef(null);

    useEffect(() => { setTimeout(() => inputRef.current?.focus(), 50); }, []);

    const submit = (e) => {
      e?.preventDefault();
      if (value === PASSWORD) {
        try { localStorage.setItem(AUTH_KEY, 'ok'); } catch {}
        onUnlock();
      } else {
        setErr('wrong');
        setValue('');
        setTimeout(() => setErr(''), 1200);
      }
    };

    return (
      <div className="gate">
        <form className="gate-card" onSubmit={submit}>
          <div className="gate-eyebrow">TRAINLOOP</div>
          <h1 className="gate-title">train<span className="accent">.</span>loop</h1>
          <input
            ref={inputRef}
            type="password"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="gate-input"
            placeholder="••••"
            inputMode="text"
          />
          <div className="gate-err">{err && '✗ try again'}</div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '14px', marginTop: 8 }}>ENTER</button>
          <div className="gate-hint">personal workout tracker</div>
        </form>
      </div>
    );
  }

  window.TL.components.PasswordGate = PasswordGate;
})();
