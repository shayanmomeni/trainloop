// Measurements tab: weekly body data entries with weight + waist line charts.
// Photos are resized to ~800px before being stored as JPEG base64 to keep
// IndexedDB small (a full-resolution phone photo is multi-MB; the resized
// version is ~60-100KB).
;(() => {
  window.TL = window.TL || {};
  window.TL.components = window.TL.components || {};
  const { useState, useEffect, useMemo, useRef } = React;
  const { Icon, NumberStepper, LineChart, EditDeleteSheet } = window.TL.components;
  const { isoDate } = window.TL.utils;
  const { getActiveBlock, BUILTIN_BLOCK } = window.TL.blocks;

  const PHOTO_MAX_DIM = 800;
  const PHOTO_QUALITY = 0.85;

  function fileToResizedJpeg(file, maxDim = PHOTO_MAX_DIM) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.round(img.width * scale);
          const h = Math.round(img.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', PHOTO_QUALITY));
        };
        img.onerror = () => reject(new Error('Image decode failed'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('File read failed'));
      reader.readAsDataURL(file);
    });
  }

  function PhotoPicker({ label, value, onChange }) {
    const inputRef = useRef(null);
    const [busy, setBusy] = useState(false);
    const handle = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setBusy(true);
      try {
        const b64 = await fileToResizedJpeg(file);
        onChange(b64);
      } catch {} finally {
        setBusy(false);
        e.target.value = '';
      }
    };
    return (
      <div>
        <div className="label">{label}</div>
        <div className="row gap-2" style={{ alignItems: 'flex-start' }}>
          {value
            ? <img src={value} alt="" style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)' }} />
            : <div style={{ width: 80, height: 80, borderRadius: 10, border: '1px dashed var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--mute)', fontSize: 22 }}>+</div>}
          <div className="col gap-2" style={{ flex: 1 }}>
            <button type="button" onClick={() => inputRef.current?.click()} className="btn btn-dark" style={{ padding: '8px 12px', fontSize: 12 }}>
              {busy ? 'PROCESSING…' : (value ? 'REPLACE PHOTO' : 'CAPTURE PHOTO')}
            </button>
            {value && (
              <button type="button" onClick={() => onChange(null)} className="small-link" style={{ textAlign: 'left' }}>remove</button>
            )}
            <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={handle} style={{ display: 'none' }} />
          </div>
        </div>
      </div>
    );
  }

  function MeasurementForm({ open, onClose, initial, onSave }) {
    const [date, setDate] = useState(isoDate());
    const [weightKg, setWeightKg] = useState(0);
    const [bodyFatPct, setBodyFatPct] = useState(0);
    const [skeletalMuscleKg, setSkeletalMuscleKg] = useState(0);
    const [waistCm, setWaistCm] = useState(0);
    const [frontPhoto, setFrontPhoto] = useState(null);
    const [sidePhoto, setSidePhoto] = useState(null);
    const [notes, setNotes] = useState('');

    useEffect(() => {
      if (!open) return;
      const m = initial || {};
      setDate(m.date || isoDate());
      setWeightKg(m.weightKg || 0);
      setBodyFatPct(m.bodyFatPct || 0);
      setSkeletalMuscleKg(m.skeletalMuscleKg || 0);
      setWaistCm(m.waistCm || 0);
      setFrontPhoto(m.frontPhotoBase64 || null);
      setSidePhoto(m.sidePhotoBase64 || null);
      setNotes(m.notes || '');
    }, [open, initial]);
    if (!open) return null;

    const save = () => {
      onSave({
        date,
        weightKg: +weightKg || null,
        bodyFatPct: +bodyFatPct || null,
        skeletalMuscleKg: +skeletalMuscleKg || null,
        waistCm: +waistCm || null,
        frontPhotoBase64: frontPhoto || null,
        sidePhotoBase64: sidePhoto || null,
        notes: notes || '',
      });
      onClose();
    };

    return (
      <div className="modal-backdrop" onClick={onClose}>
        <div className="modal" onClick={(e) => e.stopPropagation()}>
          <div className="row between" style={{ marginBottom: 14 }}>
            <h2>{initial ? 'Edit measurement' : 'New measurement'}</h2>
            <button onClick={onClose} className="close"><Icon name="x" size={18} /></button>
          </div>
          <div className="col gap-3">
            <div>
              <div className="label">Date</div>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="text-input" />
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Weight (kg)</div>
                <NumberStepper value={weightKg} onChange={setWeightKg} step={0.1} coarseStep={1} min={0} decimals={1} editable />
              </div>
              <div>
                <div className="label">Waist (cm)</div>
                <NumberStepper value={waistCm} onChange={setWaistCm} step={0.5} coarseStep={2} min={0} decimals={1} editable />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <div className="label">Body fat %</div>
                <NumberStepper value={bodyFatPct} onChange={setBodyFatPct} step={0.1} coarseStep={1} min={0} decimals={1} editable />
              </div>
              <div>
                <div className="label">Skeletal muscle (kg)</div>
                <NumberStepper value={skeletalMuscleKg} onChange={setSkeletalMuscleKg} step={0.1} coarseStep={1} min={0} decimals={1} editable />
              </div>
            </div>
            <PhotoPicker label="Front photo (optional)" value={frontPhoto} onChange={setFrontPhoto} />
            <PhotoPicker label="Side photo (optional)" value={sidePhoto} onChange={setSidePhoto} />
            <div>
              <div className="label">Notes</div>
              <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-input" placeholder="optional" />
            </div>
          </div>
          <button onClick={save} className="btn btn-primary" style={{ width: '100%', marginTop: 16, padding: '14px' }}>SAVE MEASUREMENT</button>
        </div>
      </div>
    );
  }

  function MeasurementRow({ entry, onEdit, onDelete }) {
    const [sheetOpen, setSheetOpen] = useState(false);
    return (
      <>
        <button onClick={() => setSheetOpen(true)} className="card card-pad" style={{ textAlign: 'left', cursor: 'pointer', padding: 12, width: '100%' }}>
          <div className="row between">
            <div>
              <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)' }}>{entry.date}</div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
                {entry.weightKg != null && `${entry.weightKg}kg`}
                {entry.bodyFatPct != null && ` · ${entry.bodyFatPct}% BF`}
                {entry.waistCm != null && ` · waist ${entry.waistCm}cm`}
              </div>
              {entry.notes && <div style={{ fontSize: 11, color: 'var(--mute)', marginTop: 4, fontStyle: 'italic' }}>"{entry.notes}"</div>}
            </div>
            <div className="row gap-2">
              {entry.frontPhotoBase64 && <img src={entry.frontPhotoBase64} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} />}
              {entry.sidePhotoBase64 && <img src={entry.sidePhotoBase64} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} />}
            </div>
          </div>
        </button>
        <EditDeleteSheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          label={`Measurement ${entry.date}`}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      </>
    );
  }

  function MeasurementsTab({ data, onUpdate }) {
    const [editing, setEditing] = useState(null); // entry being edited, or {} for new
    const entries = useMemo(() => {
      return Object.values(data.measurements || {})
        .slice()
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    }, [data.measurements]);
    const latest = entries[0];

    const weightSeries = useMemo(
      () => entries
        .filter(e => e.weightKg != null)
        .map(e => ({ x: e.date, y: e.weightKg }))
      , [entries]);
    const waistSeries = useMemo(
      () => entries
        .filter(e => e.waistCm != null)
        .map(e => ({ x: e.date, y: e.waistCm }))
      , [entries]);

    const saveEntry = (entry) => {
      const activeBlock = getActiveBlock(data) || BUILTIN_BLOCK;
      const stamped = { ...entry, blockId: activeBlock.id };
      onUpdate(prev => ({
        ...prev,
        measurements: { ...prev.measurements, [entry.date]: stamped },
      }));
    };
    const deleteEntry = (date) => {
      onUpdate(prev => {
        const next = { ...prev.measurements };
        delete next[date];
        return { ...prev, measurements: next };
      });
    };

    return (
      <div className="col gap-4">
        {latest ? (
          <div className="card card-pad">
            <div className="row between">
              <div>
                <div className="hdr-eyebrow">LATEST · {latest.date}</div>
                <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4, color: 'var(--text)' }}>
                  {latest.weightKg ? `${latest.weightKg}kg` : '—'}
                </div>
                <div style={{ fontSize: 12, color: 'var(--dim)', marginTop: 2 }}>
                  {latest.bodyFatPct != null && `${latest.bodyFatPct}% BF`}
                  {latest.skeletalMuscleKg != null && ` · ${latest.skeletalMuscleKg}kg SMM`}
                  {latest.waistCm != null && ` · waist ${latest.waistCm}cm`}
                </div>
              </div>
              {(latest.frontPhotoBase64 || latest.sidePhotoBase64) && (
                <div className="row gap-2">
                  {latest.frontPhotoBase64 && <img src={latest.frontPhotoBase64} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8 }} />}
                  {latest.sidePhotoBase64 && <img src={latest.sidePhotoBase64} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8 }} />}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="card card-pad" style={{ textAlign: 'center', color: 'var(--mute)', fontSize: 13 }}>
            No measurements yet. Tap + NEW MEASUREMENT below to log your first.
          </div>
        )}

        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="trendUp" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Weight</span>
          </div>
          <div style={{ padding: 8 }}>
            <LineChart data={weightSeries} unit="kg" decimals={1} color="var(--accent)" fillColor="rgba(163,230,53,0.08)" />
          </div>
        </div>

        <div className="card">
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }} className="row gap-2">
            <Icon name="trendUp" size={16} />
            <span style={{ fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>Waist</span>
          </div>
          <div style={{ padding: 8 }}>
            <LineChart data={waistSeries} unit="cm" decimals={1} color="var(--blue)" fillColor="rgba(59,130,246,0.08)" />
          </div>
        </div>

        <button onClick={() => setEditing({})} className="btn btn-primary" style={{ padding: '14px' }}>+ NEW MEASUREMENT</button>

        {entries.length > 0 && (
          <div className="col gap-2">
            <div className="hdr-eyebrow">ALL ENTRIES</div>
            {entries.map(e => (
              <MeasurementRow key={e.date} entry={e}
                onEdit={() => setEditing(e)}
                onDelete={() => deleteEntry(e.date)} />
            ))}
          </div>
        )}

        <MeasurementForm
          open={!!editing}
          initial={editing && editing.date ? editing : null}
          onClose={() => setEditing(null)}
          onSave={saveEntry}
        />
      </div>
    );
  }

  window.TL.components.MeasurementsTab = MeasurementsTab;
})();
