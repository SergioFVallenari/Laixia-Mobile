import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionManager } from '../src/utils/session.ts';
import type { AuthSession, CompanyLogin } from '../src/types/auth.ts';

const now = Date.parse('2026-11-16T12:00:00Z');
const iso = (offset: number) => new Date(now + offset).toISOString();
function fixture(): AuthSession {
  return { selectionToken: null, token: 'access-1', tokenType: 'Bearer', expiresAt: iso(900000), refreshToken: 'a'.repeat(64), refreshExpiresAt: iso(30 * 86400000),
    selectedCompanyId: 1, companies: [{ id: 1, name: 'Hotel', role: 'OWNER' }],
    user: { id: 1, username: 'owner', name: 'Usuario', email: null, role: 'OWNER', companyId: 1, companyName: 'Hotel' } };
}
function renewed(): CompanyLogin {
  return { token: 'access-2', tokenType: 'Bearer', expiresAt: iso(900000), refreshToken: 'b'.repeat(64), refreshExpiresAt: fixture().refreshExpiresAt!, user: fixture().user! };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const unauthorized = () => Object.assign(new Error('Unauthorized'), { status: 401 });

test('no renueva innecesariamente ni cierra sesión por fallos de red del calendario', async () => {
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => {}, changed: () => {}, refresh: async () => { refreshes++; return renewed(); }, revoke: async () => {} });
  await manager.install(fixture());
  assert.equal(await manager.run(async token => token), 'access-1');
  await assert.rejects(manager.run(async () => { throw new Error('Sin conexión'); }));
  assert.equal(refreshes, 0);
  assert.equal(manager.snapshot()?.token, 'access-1');
});

test('access token vencido: serializa renovaciones y guarda el nuevo par antes de usarlo', async () => {
  const result = deferred<CompanyLogin>();
  const started = deferred<void>();
  const writes: (AuthSession | null)[] = [];
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async value => { writes.push(value); }, changed: () => {},
    refresh: async token => { refreshes++; assert.equal(token, fixture().refreshToken); started.resolve(); return result.promise; }, revoke: async () => {} });
  await manager.install({ ...fixture(), expiresAt: iso(-1000) });
  const first = manager.run(async token => token);
  const second = manager.run(async token => token);
  await started.promise;
  assert.equal(writes.at(-1)?.refreshToken, null);
  result.resolve(renewed());
  assert.deepEqual(await Promise.all([first, second]), ['access-2', 'access-2']);
  assert.equal(refreshes, 1);
  assert.equal(writes.at(-1)?.refreshToken, renewed().refreshToken);
  assert.equal(manager.snapshot()?.refreshExpiresAt, fixture().refreshExpiresAt);
});

test('401 concurrentes comparten refresh y reintentan una sola vez con el nuevo Bearer', async () => {
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => {}, changed: () => {}, refresh: async () => { refreshes++; return renewed(); }, revoke: async () => {} });
  await manager.install(fixture());
  const operation = async (token: string) => { if (token === 'access-1') throw unauthorized(); return token; };
  assert.deepEqual(await Promise.all([manager.run(operation), manager.run(operation)]), ['access-2', 'access-2']);
  assert.equal(refreshes, 1);
  let attempts = 0;
  await assert.rejects(manager.run(async () => { attempts++; throw unauthorized(); }));
  assert.equal(attempts, 2);
  assert.equal(manager.snapshot(), null);
});

test('un refresh rechazado o una respuesta perdida no reusa el refresh consumido', async () => {
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => {}, changed: () => {}, refresh: async () => { refreshes++; throw new Error('Respuesta perdida'); }, revoke: async () => {} });
  await manager.install({ ...fixture(), expiresAt: iso(-1) });
  await assert.rejects(manager.run(async token => token));
  await assert.rejects(manager.run(async token => token));
  assert.equal(refreshes, 1);
  assert.equal(manager.snapshot(), null);
});

test('logout durante refresh revoca la familia y no permite resucitar la sesión', async () => {
  const result = deferred<CompanyLogin>();
  const started = deferred<void>();
  const revoked: string[] = [];
  const writes: (AuthSession | null)[] = [];
  const manager = createSessionManager({ now: () => now, write: async value => { writes.push(value); }, changed: () => {}, refresh: async () => { started.resolve(); return result.promise; }, revoke: async token => { revoked.push(token); } });
  await manager.install({ ...fixture(), expiresAt: iso(-1) });
  const request = manager.run(async token => token);
  await started.promise;
  await manager.signOut();
  result.resolve(renewed());
  await assert.rejects(request);
  assert.equal(manager.snapshot(), null);
  assert.equal(writes.at(-1), null);
  assert.ok(revoked.includes(fixture().refreshToken!));
  assert.ok(revoked.includes(renewed().refreshToken!));
});

test('refresh vencido no se envía y sesiones antiguas siguen hasta vencer su access token', async () => {
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => {}, changed: () => {}, refresh: async () => { refreshes++; return renewed(); }, revoke: async () => {} });
  await manager.install({ ...fixture(), expiresAt: iso(-1), refreshExpiresAt: iso(-1) });
  await assert.rejects(manager.run(async token => token));
  assert.equal(refreshes, 0);
  await manager.install({ ...fixture(), refreshToken: null, refreshExpiresAt: null });
  assert.equal(await manager.run(async token => token), 'access-1');
  await manager.install({ ...fixture(), expiresAt: iso(-1), refreshToken: null, refreshExpiresAt: null });
  await assert.rejects(manager.run(async token => token));
});

test('no manda refresh si no puede guardar el marcador, ni usa un par que no pudo persistir', async () => {
  let fail = false;
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => { if (fail) throw new Error('Storage unavailable'); }, changed: () => {}, refresh: async () => { refreshes++; return renewed(); }, revoke: async () => {} });
  await manager.install({ ...fixture(), expiresAt: iso(-1) });
  fail = true;
  await assert.rejects(manager.run(async token => token));
  assert.equal(refreshes, 0);
});

test('si falla guardar las credenciales rotadas, revoca y no usa el nuevo access token', async () => {
  let operations = 0;
  const revoked: string[] = [];
  const manager = createSessionManager({ now: () => now, write: async value => { if (value?.token === 'access-2') throw new Error('Storage unavailable'); }, changed: () => {},
    refresh: async () => renewed(), revoke: async token => { revoked.push(token); } });
  await manager.install({ ...fixture(), expiresAt: iso(-1) });
  await assert.rejects(manager.run(async token => { operations++; return token; }));
  assert.equal(operations, 0);
  assert.equal(manager.snapshot(), null);
  assert.deepEqual(revoked, [renewed().refreshToken]);
});

test('renueva preventivamente y conserva una sesión nueva frente a una respuesta vieja', async () => {
  let refreshes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => {}, changed: () => {}, refresh: async () => { refreshes++; return renewed(); }, revoke: async () => {} });
  await manager.install({ ...fixture(), expiresAt: iso(30000) });
  assert.equal(await manager.run(async token => token), 'access-2');
  assert.equal(refreshes, 1);
  const oldResponse = deferred<string>();
  const started = deferred<void>();
  const request = manager.run(async () => { started.resolve(); return oldResponse.promise; });
  await started.promise;
  await manager.install({ ...fixture(), token: 'another-user-access' });
  oldResponse.resolve('stale-data');
  await assert.rejects(request);
  assert.equal(manager.snapshot()?.token, 'another-user-access');
});

test('restaurar tras lectura biométrica no reescribe las credenciales ni requiere otro prompt', async () => {
  let writes = 0;
  const manager = createSessionManager({ now: () => now, write: async () => { writes++; }, changed: () => {}, refresh: async () => renewed(), revoke: async () => {} });
  manager.restore(fixture());
  assert.equal(await manager.run(async token => token), 'access-1');
  assert.equal(writes, 0);
});
