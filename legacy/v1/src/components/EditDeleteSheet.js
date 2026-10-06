// Generic bottom-sheet for edit/delete affordance on any logged record.
//
// Props:
//   open       — boolean
//   onClose    — callback
//   label      — short identifier ("Set 3 of Dual Incline Chest Press")
//   onEdit     — callback (omitted/null = no Edit action)
//   onDelete   — callback (omitted/null = no Delete action)
//
// Delete is always behind an inline confirmation step.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon } = window.TL.components;

  function EditDeleteSheet({ open, onClose, label, onEdit, onDelete }) {
    const [confirming, setConfirming] = useState(false);
    useEffect(() => { if (!open) setConfirming(false); }, [open]);
    if (!open) return null;

    const doEdit = () => { onClose(); if (onEdit) onEdit(); };
    const doDelete = () => { onClose(); if (onDelete) onDelete(); };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal sheet" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{label || 'Record'}</div>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>

          {!confirming ? (
            <div className="col gap-2">
              {onEdit && (
                <button onClick={doEdit} className="sheet-action">
                  <Icon name="edit" size={16} />
                  <span>Edit</span>
                </button>
              )}
              {onDelete && (
                <button onClick={() => setConfirming(true)} className="sheet-action sheet-action-danger">
                  <Icon name="x" size={16} />
                  <span>Delete</span>
                </button>
              )}
              {!onEdit && !onDelete && (
                <div style={{ color: 'var(--mute)', fontSize: 12, padding: '6px 2px' }}>No actions available for this record.</div>
              )}
            </div>
          ) : (
            <div className="col gap-2">
              <div style={{ fontSize: 13, color: 'var(--text)', padding: '6px 2px' }}>Delete <span style={{ color: 'var(--red-text)', fontWeight: 700 }}>{label || 'this record'}</span>? This can't be undone.</div>
              <div className="row gap-2">
                <button onClick={() => setConfirming(false)} className="btn btn-dark flex-1" style={{ padding: '12px' }}>Cancel</button>
                <button onClick={doDelete} className="btn flex-1" style={{ padding: '12px', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>Confirm delete</button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  window.TL.components.EditDeleteSheet = EditDeleteSheet;
})();
