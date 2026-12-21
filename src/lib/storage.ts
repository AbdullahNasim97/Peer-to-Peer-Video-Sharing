/**
 * storage.ts — the one place that reads and writes browser storage.
 *
 * - The display name is kept in localStorage, so every tab and every visit
 *   reuses it.
 * - The session token is kept in sessionStorage: it survives a reload of the
 *   same tab (so the server can put you back in your room) but is not shared
 *   with other tabs, so two tabs are always two different people.
 * Every access is wrapped: storage can be blocked (private mode, policies).
 */
const KEYS = {
  name: 'fluxcast_username',
  session: 'fluxcast_session',
} as const;
const LEGACY_NAME_KEYS = ['bridgelet_username'];

function read(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}
function write(store: () => Storage, key: string, value: string | null): void {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
  } catch {
    /* storage unavailable: the app still works for this visit */
  }
}
const local = () => window.localStorage;
const session = () => window.sessionStorage;

export function readStoredName(): string {
  const name = read(local, KEYS.name) ?? LEGACY_NAME_KEYS.map((k) => read(local, k)).find(Boolean) ?? '';
  return name.trim();
}
export const saveName = (name: string) => write(local, KEYS.name, name.trim());

export const readSessionToken = () => read(session, KEYS.session) ?? '';
export const saveSessionToken = (token: string) => write(session, KEYS.session, token);

/** The room named in the URL hash (#Room%20Name), or ''. */
export function readHashRoom(): string {
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, '')).trim();
  } catch {
    return '';
  }
}
