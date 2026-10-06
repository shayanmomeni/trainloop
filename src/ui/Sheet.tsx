// Bottom sheet — the single modal pattern app-wide (§2.4). One layer max.
import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode }) {
  // Ignore backdrop taps for 300 ms after opening so a long-press release
  // can't close the sheet it just opened (v1 BACKLOG V1).
  const openedAt = useRef(0);
  useEffect(() => { if (open) openedAt.current = Date.now(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="sheet-backdrop" onClick={() => { if (Date.now() - openedAt.current > 300) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
        {title !== undefined && (
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2>{title}</h2>
            <button className="close" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

/** Edit / delete action sheet with inline delete confirmation. */
export function ActionSheet({ open, onClose, label, onEdit, onDelete, extra }: {
  open: boolean; onClose: () => void; label: string; onEdit?: () => void; onDelete?: () => void;
  extra?: { label: string; icon?: string; onClick: () => void; danger?: boolean }[];
}) {
  return (
    <Sheet open={open} onClose={onClose} title={<span style={{ fontSize: 15 }}>{label}</span>}>
      <div className="col gap-2">
        {extra?.map(a => (
          <button key={a.label} className={`sheet-action${a.danger ? ' danger' : ''}`} onClick={() => { onClose(); a.onClick(); }}>
            {a.icon && <Icon name={a.icon} />}<span>{a.label}</span>
          </button>
        ))}
        {onEdit && <button className="sheet-action" onClick={() => { onClose(); onEdit(); }}><Icon name="edit" /><span>Edit</span></button>}
        {onDelete && <ConfirmButton label="Delete" confirmLabel="Confirm delete" onConfirm={() => { onClose(); onDelete(); }} />}
      </div>
    </Sheet>
  );
}

/** Two-tap destructive button: first tap arms, second confirms, 4 s to decide. */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = 'sheet-action danger', icon = 'x' }: {
  label: string; confirmLabel: string; onConfirm: () => void; className?: string; icon?: string;
}) {
  const [armed, setArmed] = useArmed();
  return (
    <button className={className} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      <Icon name={armed ? 'alert' : icon} /><span>{armed ? confirmLabel : label}</span>
    </button>
  );
}

import { useState } from 'react';
function useArmed(): [boolean, (v: boolean) => void] {
  const [armed, set] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => set(false), 4000);
    return () => window.clearTimeout(t);
  }, [armed]);
  return [armed, set];
}
