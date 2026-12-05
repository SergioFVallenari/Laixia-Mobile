import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expirationTime, mobileAuthPath, restoreSession, validateCompanyLogin, validateLogin } from '../src/utils/auth.ts';

const response = { token: 'test-token', companies: [
  { id: 1, name: 'El Nomada', role: 'OWNER' },
  { id: 19, name: 'El caracol', role: 'OWNER' },
] };

test('login conserva los hoteles y exige una selección explícita', () => {
  assert.deepEqual(validateLogin(response), { selectionToken: response.token, token: null, tokenType: null, expiresAt: null, refreshToken: null, refreshExpiresAt: null, companies: response.companies, selectedCompanyId: null, user: null });
  assert.deepEqual(validateLogin({ data: response }), validateLogin(response));
  assert.equal(validateLogin({ ...response, companies: [response.companies[0]] }).selectedCompanyId, null);
});

test('permite una cuenta sin hoteles para mostrar el estado vacío', () => {
  assert.deepEqual(validateLogin({ token: 'test-token', companies: [] }).companies, []);
});

test('rechaza respuestas incompletas, hoteles inválidos y duplicados', () => {
  for (const value of [null, {}, { ...response, token: '' }, { token: 'test-token' },
    { ...response, companies: [null] }, { ...response, companies: [{ id: '1', name: 'Hotel', role: 'OWNER' }] },
    { ...response, companies: [response.companies[0], response.companies[0]] }]) {
    assert.throws(() => validateLogin(value));
  }
});

test('restaura únicamente sesiones móviles completas del hotel correcto', () => {
  const user = { id: 1, username: 'owner', role: 'OWNER', name: 'Usuario', email: 'owner@example.com', companyId: 19, companyName: 'El caracol' };
  const session = { ...validateLogin(response), selectionToken: null, token: 'mobile-token', tokenType: 'Bearer', expiresAt: '2030-01-01T00:00:00Z', selectedCompanyId: 19, user };
  assert.deepEqual(restoreSession(session), session);
  assert.deepEqual(restoreSession(validateLogin(response)), validateLogin(response));
  assert.throws(() => restoreSession({ ...session, selectedCompanyId: 1 }));
  assert.throws(() => restoreSession({ ...session, selectedCompanyId: 999 }));
  assert.throws(() => restoreSession({ ...response, selectedCompanyId: 19, user }));
});

test('valida el usuario del segundo login y rechaza otro hotel o una respuesta incompleta', () => {
  const user = { id: 1, username: 'owner', role: 'OWNER', name: 'Usuario', email: 'owner@example.com', companyId: 1, companyName: 'El Nomada' };
  const data = { token: 'mobile-token', tokenType: 'Bearer', expiresAt: '2030-01-01T00:00:00Z', user };
  assert.deepEqual(validateCompanyLogin({ data }, 1), { ...data, refreshToken: null, refreshExpiresAt: null });
  for (const value of [null, {}, { user }, { data: { user } },
    { data: { ...data, token: '' } }, { data: { ...data, tokenType: 'Basic' } },
    { data: { ...data, expiresAt: 'invalid' } },
    { data: { ...data, user: { ...user, id: '1' } } }, { data: { ...data, user: { ...user, role: '' } } }]) {
    assert.throws(() => validateCompanyLogin(value, 1));
  }
  assert.throws(() => validateCompanyLogin({ data }, 19));
});

test('el token inicial no queda disponible como token de calendario', () => {
  const pending = validateLogin(response);
  assert.equal(pending.token, null);
  assert.equal(pending.selectionToken, response.token);
});

test('preserva el refresh rotatorio y prefiere accessToken al alias token', () => {
  const user = { id: 1, username: 'owner', role: 'OWNER', name: null, email: null, companyId: 1 };
  const data = { accessToken: 'new-access', token: 'alias', tokenType: 'Bearer', expiresAt: '2030-01-01T00:00:00Z', refreshToken: 'a'.repeat(64), refreshExpiresAt: '2030-01-30T00:00:00Z', user };
  const parsed = validateCompanyLogin({ data }, 1, 'Hotel');
  assert.equal(parsed.token, 'new-access');
  assert.equal(parsed.refreshToken, data.refreshToken);
  assert.equal(parsed.user.companyName, 'Hotel');
  assert.equal(parsed.user.name, null);
  assert.throws(() => validateCompanyLogin({ data: { ...data, refreshToken: 'invalid' } }, 1));
  assert.throws(() => validateCompanyLogin({ data: { ...data, refreshExpiresAt: null } }, 1));
});

test('resuelve refresh/logout sin duplicar prefijos y convierte vencimientos', () => {
  assert.equal(mobileAuthPath('refresh'), '/api/mobile/auth/refresh');
  assert.equal(mobileAuthPath('logout', '/auth/login/company'), '/auth/logout');
  assert.equal(expirationTime('2030-01-01T00:00:00Z'), Date.parse('2030-01-01T00:00:00Z'));
  assert.equal(expirationTime(1790000000), 1790000000000);
  assert.equal(expirationTime(1790000000000), 1790000000000);
});
