import type { AuthSession, CompanyLogin } from '../types/auth.ts';
import { expirationTime } from './auth.ts';

interface Dependencies {
  write: (session: AuthSession | null) => Promise<void>;
  changed: (session: AuthSession | null) => void;
  refresh: (token: string, companyId: number, companyName: string) => Promise<CompanyLogin>;
  revoke: (token: string) => Promise<void>;
  now?: () => number;
}

// Single owner for credentials. Rotation is single-flight and storage writes are
// ordered so a delayed response cannot restore a session after sign-out.
export function createSessionManager(deps: Dependencies) {
  let current: AuthSession | null = null;
  let generation = 0;
  let writes = Promise.resolve();
  let rotation: Promise<string> | null = null;
  let rotatingToken: string | null = null;
  const now = deps.now ?? Date.now;
  const expired = () => new Error('Tu sesión venció. Volvé a iniciar sesión.');
  const changedSession = () => new Error('La sesión cambió. Intentá nuevamente.');

  function write(value: AuthSession | null, version: number) {
    const job = writes.catch(() => undefined).then(async () => {
      if (version !== generation) throw changedSession();
      await deps.write(value);
      if (version !== generation) throw changedSession();
    });
    writes = job.catch(() => undefined);
    return job;
  }

  async function commit(value: AuthSession, version: number) {
    await write(value, version);
    current = value;
    deps.changed(value);
  }

  async function clear() {
    const version = ++generation;
    current = null;
    rotation = null;
    deps.changed(null);
    await write(null, version);
  }

  async function install(value: AuthSession) {
    const version = ++generation;
    rotation = null;
    await commit(value, version);
  }

  function restore(value: AuthSession) {
    ++generation;
    rotation = null;
    current = value;
    deps.changed(value);
  }

  function rotate(): Promise<string> {
    if (rotation) return rotation;
    const before = current;
    const version = generation;
    if (!before?.refreshToken || !before.selectedCompanyId || expirationTime(before.refreshExpiresAt) <= now()) {
      return clear().then(() => { throw expired(); });
    }
    const token = before.refreshToken;
    rotatingToken = token;
    const job = (async () => {
      // Persist a consumed marker BEFORE sending. A crash or a lost response must
      // never cause replay of a rotated token (which revokes the whole family).
      await commit({ ...before, refreshToken: null, refreshExpiresAt: null }, version);
      let result: CompanyLogin;
      try {
        result = await deps.refresh(token, before.selectedCompanyId!, before.user?.companyName ?? '');
        if (!result.refreshToken || !result.refreshExpiresAt || result.user.companyId !== before.selectedCompanyId) throw expired();
      } catch (error) {
        if (version === generation) await clear();
        throw error;
      }
      if (version !== generation) {
        await deps.revoke(result.refreshToken!).catch(() => undefined);
        throw changedSession();
      }
      try {
        await commit({ ...before, ...result, selectionToken: null }, version);
      } catch (error) {
        await deps.revoke(result.refreshToken!).catch(() => undefined);
        if (version === generation) await clear();
        throw error;
      }
      return result.token;
    })();
    rotation = job;
    void job.finally(() => {
      if (rotation === job) rotation = null;
      if (rotatingToken === token) rotatingToken = null;
    }).catch(() => undefined);
    return job;
  }

  async function accessToken() {
    if (rotation) return rotation;
    if (!current?.token || !current.selectedCompanyId) throw expired();
    if (expirationTime(current.expiresAt) > now() + 60000) return current.token;
    // Old sessions without refresh remain usable until their access token expires.
    if (!current.refreshToken && expirationTime(current.expiresAt) > now()) return current.token;
    return rotate();
  }

  async function run<T>(operation: (token: string) => Promise<T>): Promise<T> {
    const version = generation;
    const token = await accessToken();
    if (version !== generation) throw changedSession();
    try {
      const result = await operation(token);
      if (version !== generation) throw changedSession();
      return result;
    } catch (error) {
      if (version !== generation) throw changedSession();
      if (!error || typeof error !== 'object' || !('status' in error) || error.status !== 401) throw error;
      // Another request may already have rotated the rejected access token.
      const nextToken = rotation ? await rotation : current?.token !== token && current?.token ? current.token : await rotate();
      if (version !== generation) throw changedSession();
      try {
        const result = await operation(nextToken);
        if (version !== generation) throw changedSession();
        return result;
      } catch (retryError) {
        if (version === generation && retryError && typeof retryError === 'object' && 'status' in retryError && retryError.status === 401) await clear();
        throw retryError;
      }
    }
  }

  async function signOut() {
    const token = current?.refreshToken ?? rotatingToken;
    try { await clear(); }
    finally { if (token) await deps.revoke(token).catch(() => undefined); }
  }

  return { install, restore, clear, run, signOut, snapshot: () => current };
}
