// Slice 2. Placeholder so the shell compiles; the real screen replaces this.
import { skipMigration } from '@/data/store';

export function MigrationScreen() {
  return (
    <div className="gate"><div className="card card-pad col gap-3" style={{ maxWidth: 420 }}>
      <h2>v1 data found</h2>
      <div className="dim small">The migration screen arrives in slice 2.</div>
      <button className="btn btn-ghost" onClick={() => void skipMigration()}>Continue without migrating</button>
    </div></div>
  );
}
