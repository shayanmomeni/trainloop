// DEV ONLY: `?devseed=v1` writes the synthetic v1 blob into the v1 `kv` store
// so the migration screen can be exercised without real data. Stripped from
// production builds by the import.meta.env.DEV guard in main.tsx.
import { openTrainloopDB, V1_KV_KEY } from './db';
import { makeV1Sample } from './migrations/fixtures/v1-sample';

export async function devSeedIfRequested(): Promise<boolean> {
  const p = new URLSearchParams(location.search);
  if (p.get('devseed') !== 'v1') return false;
  const db = await openTrainloopDB();
  await db.put('kv', makeV1Sample(), V1_KV_KEY);
  await db.delete('meta', 'meta');
  history.replaceState(null, '', location.pathname);
  console.info('[devseed] v1 sample written; migration screen should appear');
  return true;
}
