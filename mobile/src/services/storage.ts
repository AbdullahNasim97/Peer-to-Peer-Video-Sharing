/**
 * mobile/src/services/storage.ts
 * Cross-platform storage for the React Native client.
 * Reads are synchronous from memory. On a phone, hydrateStorage() fills that
 * memory from AsyncStorage at start-up and every write is saved back to it.
 * On RN Web, localStorage is used directly.
 */
import type { AsyncStorageStatic } from '@react-native-async-storage/async-storage';

type WebStorage = { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void };

const memoryStore = new Map<string, string>();
const webStorage = (): WebStorage | null =>
  (globalThis as unknown as { localStorage?: WebStorage }).localStorage ?? null;

let nativeStorage: AsyncStorageStatic | null = null;

/** Loads saved values. Never rejects: without storage the app still works, but forgets. */
export async function hydrateStorage(): Promise<void> {
  if (webStorage()) return;
  try {
    // Required here because an older app build without the native module throws on import.
    const store: AsyncStorageStatic = require('@react-native-async-storage/async-storage').default;
    const keys = (await store.getAllKeys()).filter((k) => /^(nearcast|fluxcast)_/.test(k));
    for (const [key, value] of await store.multiGet(keys)) {
      if (value !== null) memoryStore.set(key, value);
    }
    nativeStorage = store;
  } catch (err) {
    console.warn('[Storage] Settings will not be kept after the app closes:', err);
  }
}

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
  nativeStorage?.setItem(key, value).catch(() => {});
}
function rawRemove(key: string): void {
  try {
    webStorage()?.removeItem(key);
  } catch { /* storage blocked */ }
  memoryStore.delete(key);
  nativeStorage?.removeItem(key).catch(() => {});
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
