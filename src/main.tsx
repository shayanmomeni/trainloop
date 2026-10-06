import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './styles/tokens.css';
import './styles/base.css';
import { App } from './app/App';
import { boot } from './data/store';
import { toast } from './ui/toastBus';
import { installAudioUnlock } from './ui/sound';

installAudioUnlock();

// One-time: drop the v1 service worker's caches (trainloop-v53 etc.) after cutover.
// Workbox only cleans its own; v1's cache-first entries would otherwise sit around forever.
if ('caches' in window) {
  void caches.keys().then(keys => Promise.all(keys.filter(k => /^trainloop-v\d+$/.test(k)).map(k => caches.delete(k)))).catch(() => undefined);
}

// Service worker: precached build, auto-update with a reload prompt (ADR-05).
const updateSW = registerSW({
  onNeedRefresh() {
    toast('Update ready', { action: { label: 'Reload', onClick: () => { void updateSW(true); } }, ms: 15000 });
  },
  onOfflineReady() { /* silent: offline is the default state in the gym */ },
});

(async () => {
  if (import.meta.env.DEV) {
    const { devSeedIfRequested } = await import('./data/devseed');
    await devSeedIfRequested();
  }
  await boot();
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
