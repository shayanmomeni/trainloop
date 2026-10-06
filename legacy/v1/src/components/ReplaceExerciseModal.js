// Replace-exercise modal. Captures custom name + load type + body part for an
// in-session swap. Save calls onSave({customName, loadType, bodyPart, slug}).
// Undo (only visible when editing an existing replacement) calls onUndo().
//
// Same form doubles as the "Add exercise" picker (mode="add"): no base
// exercise to replace, so the "Replacing:" line and Undo are dropped and the
// copy switches to add-flavoured labels. Save emits the identical payload.
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect } = React;
  const { Icon } = window.TL.components;

  const LOAD_TYPES = [
    { id: 'stack',      label: 'Stack (single weight)' },
    { id: 'plate',      label: 'Plate-loaded (per side)' },
    { id: 'dumbbell',   label: 'Dumbbell (per hand)' },
    { id: 'bodyweight', label: 'Bodyweight' },
  ];
  const BODY_PARTS = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'legs', 'calves', 'core', 'forearms'];

  function slugify(name) {
    return String(name).toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function ReplaceExerciseModal({ open, onClose, exercise, currentReplacement, onSave, onUndo, mode = 'replace' }) {
    const isAdd = mode === 'add';
    const [name, setName] = useState('');
    const [loadType, setLoadType] = useState('stack');
    const [bodyPart, setBodyPart] = useState('chest');

    useEffect(() => {
      if (!open) return;
      if (currentReplacement) {
        setName(currentReplacement.customName || '');
        setLoadType(currentReplacement.loadType || 'stack');
        setBodyPart(currentReplacement.bodyPart || 'chest');
      } else {
        setName('');
        setLoadType(exercise?.loadType || 'stack');
        setBodyPart('chest');
      }
    }, [open, exercise, currentReplacement]);

    if (!open) return null;
    if (!isAdd && !exercise) return null;

    const trimmed = name.trim();
    const save = () => {
      if (!trimmed) return;
      onSave({
        customName: trimmed,
        loadType,
        bodyPart,
        slug: slugify(trimmed) || (exercise ? `${exercise.id}-custom` : 'custom'),
      });
      onClose();
    };
    const undo = () => { onUndo?.(); onClose(); };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 12 }}>
            <h2>{isAdd ? 'Add exercise' : (currentReplacement ? 'Edit replacement' : 'Replace exercise')}</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>

          {isAdd ? (
            <div style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 14 }}>
              Adds an exercise to today's session only — the program template is untouched.
            </div>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--mute)', marginBottom: 14 }}>
              Replacing: <span className="code-tag">{exercise.code}</span>{' '}
              <span style={{ color: 'var(--dim)' }}>{exercise.name}</span>
            </div>
          )}

          <div className="col gap-3">
            <div>
              <div className="label">Custom name</div>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-input"
                placeholder="e.g. Incline Bench Press"
                autoFocus
              />
            </div>
            <div>
              <div className="label">Load type</div>
              <select value={loadType} onChange={(e) => setLoadType(e.target.value)} className="select-input">
                {LOAD_TYPES.map(lt => (
                  <option key={lt.id} value={lt.id}>{lt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <div className="label">Body part</div>
              <select value={bodyPart} onChange={(e) => setBodyPart(e.target.value)} className="select-input">
                {BODY_PARTS.map(bp => (
                  <option key={bp} value={bp}>{bp[0].toUpperCase() + bp.slice(1)}</option>
                ))}
              </select>
            </div>
          </div>

          <button
            onClick={save}
            disabled={!trimmed}
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 18, padding: '14px' }}
          >
            {isAdd ? 'Add exercise' : (currentReplacement ? 'Update replacement' : 'Save replacement')}
          </button>

          {!isAdd && currentReplacement && (
            <button onClick={undo} className="small-link" style={{ width: '100%', textAlign: 'center', marginTop: 6 }}>
              Undo replacement
            </button>
          )}
        </div>
      </div>
    );
  }

  window.TL.components.ReplaceExerciseModal = ReplaceExerciseModal;
})();
