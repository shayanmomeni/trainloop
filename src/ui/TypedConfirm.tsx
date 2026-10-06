// Typed confirmation for irreversible actions (ADR-11): the user must type a
// word before the destructive button enables.
import { useState } from 'react';

export function TypedConfirm({ word, label, description, onConfirm, busy }: {
  word: string; label: string; description: string; onConfirm: () => void | Promise<void>; busy?: boolean;
}) {
  const [typed, setTyped] = useState('');
  const ok = typed.trim().toUpperCase() === word.toUpperCase();
  return (
    <div className="col gap-2">
      <div className="small" style={{ lineHeight: 1.45 }}>{description}</div>
      <input className="text-input" value={typed} onChange={e => setTyped(e.target.value)} placeholder={`Type ${word} to confirm`}
        autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
      <button className="btn btn-danger-solid btn-block" disabled={!ok || busy} onClick={() => void onConfirm()}>{busy ? 'Working…' : label}</button>
    </div>
  );
}
