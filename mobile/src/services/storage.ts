/**
 * mobile/src/services/storage.ts
 * Cross-platform persistent storage utility for React Native mobile client.
 * Uses globalThis.localStorage when running in Hermes / RN Web, with in-memory fallback.
 */

const memoryStore = new Map<string, string>();

export const mobileStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
        return (globalThis as any).localStorage.getItem(key);
      }
    } catch {}
    return memoryStore.get(key) || null;
  },
  setItem: (key: string, value: string): void => {
    try {
      if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
        (globalThis as any).localStorage.setItem(key, value);
      }
    } catch {}
    memoryStore.set(key, value);
  },
  removeItem: (key: string): void => {
    try {
      if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
        (globalThis as any).localStorage.removeItem(key);
      }
    } catch {}
    memoryStore.delete(key);
  },
};
