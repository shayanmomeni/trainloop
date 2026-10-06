// Slice 4 (session mode). Placeholder until then.
export function useSessionBarVisible(): boolean { return false; }

export function TrainScreen() {
  return (
    <div className="col gap-3">
      <h1 className="hdr-title">Train</h1>
      <div className="card empty">Session mode arrives in slice 4.</div>
    </div>
  );
}
