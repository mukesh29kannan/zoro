import type { Store } from './training';
let latest: Store | null = null;
export function rememberSessionStore(store: Store) { latest = store; }
export function recoverSessionStore(): Store | null { return latest; }
