import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionVault } from '../src/utils/sessionVault.ts';
import { BIOMETRIC_LOCK_DELAY, shouldAutoUnlock, shouldLockBiometrics } from '../src/utils/biometricLock.ts';

function fixture(activationAuthenticatesOnWrite = false) {
  const data = new Map<string, string>([['session', 'credentials']]);
  const calls: { action: string; key: string; protectedValue: boolean }[] = [];
  let rejectProtectedReads = false;
  let rejectProtectedWrites = false;
  const vault = createSessionVault('session', {
    get: async (key, protectedValue) => {
      calls.push({ action: 'get', key, protectedValue });
      if (protectedValue && rejectProtectedReads) throw new Error('User canceled');
      return data.get(key) ?? null;
    },
    set: async (key, value, protectedValue) => {
      calls.push({ action: 'set', key, protectedValue });
      if (protectedValue && rejectProtectedWrites) throw new Error('User canceled');
      data.set(key, value);
    },
    remove: async (key, protectedValue) => { calls.push({ action: 'remove', key, protectedValue }); data.delete(key); },
  }, { activationAuthenticatesOnWrite });
  return { vault, data, calls, cancel: (value: boolean) => { rejectProtectedReads = value; }, cancelWrite: () => { rejectProtectedWrites = true; } };
}

test('activar biometría verifica almacenamiento protegido y elimina la copia sin autenticación', async () => {
  const { vault, data, calls } = fixture();
  assert.equal(await vault.initialize(), false);
  await vault.enable('credentials');
  assert.equal(vault.isEnabled(), true);
  assert.equal(data.has('session'), false);
  assert.equal(data.get('session.biometric'), 'credentials');
  assert.equal(data.get('session.biometric.enabled'), '1');
  assert.ok(calls.some(call => call.action === 'get' && call.protectedValue));
  await vault.write('rotated credentials');
  assert.equal(data.get('session.biometric'), 'rotated credentials');
  assert.equal(data.has('session'), false);
  assert.ok(calls.filter(call => call.action === 'set' && call.key === 'session.biometric').every(call => call.protectedValue));
});

test('arrancar con protección no lee credenciales; desbloquear exige lectura autenticada', async () => {
  const { vault, data, calls } = fixture();
  data.delete('session');
  data.set('session.biometric.enabled', '1');
  data.set('session.biometric', 'credentials');
  assert.equal(await vault.initialize(), true);
  assert.equal(calls.filter(call => call.key === 'session.biometric').length, 0);
  assert.equal(await vault.read(), 'credentials');
  assert.ok(calls.some(call => call.action === 'get' && call.key === 'session.biometric' && call.protectedValue));
});

test('cancelar desbloqueo no borra la sesión ni desactiva la protección', async () => {
  const { vault, data, cancel } = fixture();
  await vault.enable('credentials');
  cancel(true);
  await assert.rejects(vault.read());
  assert.equal(vault.isEnabled(), true);
  assert.equal(data.get('session.biometric'), 'credentials');
  await assert.rejects(vault.disable());
  assert.equal(data.has('session'), false);
  assert.equal(vault.isEnabled(), true);
});

test('cancelar activación conserva la sesión anterior y elimina el candidato protegido', async () => {
  const { vault, data, cancel } = fixture();
  cancel(true);
  await assert.rejects(vault.enable('credentials'));
  assert.equal(data.get('session'), 'credentials');
  assert.equal(data.has('session.biometric'), false);
  assert.equal(vault.isEnabled(), false);
});

test('desactivar exige autenticación y logout borra ambas claves y la preferencia', async () => {
  const { vault, data } = fixture();
  await vault.enable('credentials');
  await vault.disable();
  assert.equal(vault.isEnabled(), false);
  assert.equal(data.get('session'), 'credentials');
  assert.equal(data.has('session.biometric'), false);
  await vault.enable('credentials');
  await vault.write(null);
  assert.equal(vault.isEnabled(), false);
  assert.equal(data.size, 0);
});

test('biometría invalidada no recupera una copia alternativa sin autenticación', async () => {
  const { vault, data } = fixture();
  await vault.enable('credentials');
  data.delete('session.biometric');
  data.set('session', 'stale plain copy');
  assert.equal(await vault.read(), null);
  assert.equal(vault.isEnabled(), true);
});

test('al volver del fondo se bloquea al minuto, no en aperturas cortas ni sin opt-in', () => {
  assert.equal(BIOMETRIC_LOCK_DELAY, 60000);
  assert.equal(shouldLockBiometrics(true, 1000, 60999), false);
  assert.equal(shouldLockBiometrics(true, 1000, 61000), true);
  assert.equal(shouldLockBiometrics(false, 1000, 120000), false);
  assert.equal(shouldLockBiometrics(true, null, 120000), false);
});

test('una eliminación fallida no desactiva la preferencia biométrica', async () => {
  const data = new Map([['session.biometric.enabled', '1'], ['session.biometric', 'credentials']]);
  const vault = createSessionVault('session', {
    get: async key => data.get(key) ?? null,
    set: async (key, value) => { data.set(key, value); },
    remove: async key => { if (key === 'session.biometric') throw new Error('Storage failure'); data.delete(key); },
  });
  await vault.initialize();
  await assert.rejects(vault.clear());
  assert.equal(vault.isEnabled(), true);
  assert.equal(data.get('session.biometric.enabled'), '1');
});

test('Android activa con una única operación autenticada, sin lectura que duplique el prompt', async () => {
  const { vault, data, calls } = fixture(true);
  await vault.initialize();
  await vault.enable('credentials');
  const protectedCalls = calls.filter(call => call.protectedValue && call.action !== 'remove');
  assert.deepEqual(protectedCalls.map(call => call.action), ['set']);
  assert.equal(vault.isEnabled(), true);
  assert.equal(data.has('session'), false);
  await vault.read();
  assert.equal(calls.filter(call => call.protectedValue && call.action === 'get').length, 1);
});

test('Android: cancelar la escritura de activación no habilita biometría ni pierde la sesión', async () => {
  const { vault, data, cancelWrite } = fixture(true);
  cancelWrite();
  await assert.rejects(vault.enable('credentials'));
  assert.equal(vault.isEnabled(), false);
  assert.equal(data.get('session'), 'credentials');
  assert.equal(data.has('session.biometric.enabled'), false);
});

test('desbloqueo automático solo en primer plano y una vez por bloqueo; cancelar no repite', () => {
  const initial = { locked: true, obscured: false, busy: false, attempted: false };
  assert.equal(shouldAutoUnlock(initial), true);
  assert.equal(shouldAutoUnlock({ ...initial, locked: false }), false);
  assert.equal(shouldAutoUnlock({ ...initial, obscured: true }), false);
  assert.equal(shouldAutoUnlock({ ...initial, busy: true }), false);
  const attempted = { ...initial, attempted: true };
  assert.equal(shouldAutoUnlock(attempted), false);
  assert.equal(shouldAutoUnlock({ ...attempted, obscured: true }), false);
  assert.equal(shouldAutoUnlock({ ...attempted, busy: true }), false);
  // The next lock screen gets a fresh attempt, not a retry loop after cancel.
  assert.equal(shouldAutoUnlock(initial), true);
});
