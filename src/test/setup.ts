// Vitest global setup: give Node a real-enough IndexedDB so the data layer and
// the migration can be tested without a browser.
import 'fake-indexeddb/auto';
