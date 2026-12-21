/**
 * mobile/src/services/storage.ts
 * Cross-platform storage for the React Native client.
 * Uses globalThis.localStorage when it exists (RN Web), otherwise memory only.
 * Note: on native Android/iOS there is no localStorage, so values last only
 * until the app is closed. Persisting them needs a native storage module.
 */

type WebStorage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

const memoryStore = new Map<string, string>();
const webStorage = (): WebStorage | null =>
  (globalThis as unknown as { localStorage?: WebStorage }).localStorage ?? null;

function rawGet(key: string): string | null {
  try {
    const store = webStorage();
    if (store) return store.getItem(key);
  } catch { /* storage blocked */ }
  return memoryStore.get(key) ?? null;
}
function rawSet(key: string, value: string): void {
  try {
    webStorage()?.setItem(key, value);
  } catch { /* storage blocked */ }
  memoryStore.set(key, value);
}
function rawRemove(key: string): void {
  try {
    webStorage()?.removeItem(key);
  } catch { /* storage blocked */ }
  memoryStore.delete(key);
}

export const mobileStorage = {
  /** Values saved under the app's old name (fluxcast_*) are moved to nearcast_* on first read. */
  getItem(key: string): string | null {
    const value = rawGet(key);
    if (value !== null || !key.startsWith('nearcast_')) return value;
    const oldKey = 'fluxcast_' + key.slice('nearcast_'.length);
    const old = rawGet(oldKey);
    if (old !== null) {
      rawSet(key, old);
      rawRemove(oldKey);
    }
    return old;
  },
  setItem: rawSet,
  removeItem: rawRemove,
};
