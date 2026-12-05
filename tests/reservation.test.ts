import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canRegisterReservation, reservationActionPath, reservationAmount, reservationDate, reservationNights, reservationText } from '../src/utils/reservation.ts';

test('formatea importes reales sin asumir moneda ni inventar ceros', () => {
  assert.equal(reservationAmount('50000'), '50.000,00');
  assert.equal(reservationAmount(0), '0,00');
  for (const value of [null, undefined, '', ' ', 'abc', -1, {}, Infinity]) assert.equal(reservationAmount(value), null);
});

test('calcula noches por fechas y soporta cambios de mes y año bisiesto', () => {
  assert.equal(reservationNights('2026-11-12', '2026-11-13'), 1);
  assert.equal(reservationNights('2026-11-30', '2026-12-02'), 2);
  assert.equal(reservationNights('2028-02-28', '2028-03-01'), 2);
  assert.equal(reservationNights('2026-11-13', '2026-11-12'), null);
  assert.equal(reservationNights(null, '2026-11-12'), null);
  assert.equal(reservationDate('2026-02-30'), null);
});

test('tolera campos faltantes o inesperados sin mostrar objetos como texto', () => {
  assert.equal(reservationText('  Huésped  '), 'Huésped');
  for (const value of [null, undefined, {}, 123, ' ']) assert.equal(reservationText(value), null);
});

test('habilita entrada en la fecha de check-in y salida en la de check-out con sus estados respectivos', () => {
  const reservation = { id: 21, status: 'RESERVED', checkIn: '2026-11-12', checkOut: '2026-11-13' };
  assert.equal(canRegisterReservation(reservation, 'check-in', '2026-11-12'), true);
  assert.equal(canRegisterReservation(reservation, 'check-out', '2026-11-12'), false);
  const checkedIn = { ...reservation, status: 'CHECKED_IN' };
  assert.equal(canRegisterReservation(checkedIn, 'check-out', '2026-11-13'), true);
  assert.equal(canRegisterReservation(checkedIn, 'check-out', '2026-11-12'), false);
  assert.equal(canRegisterReservation(reservation, 'check-out', '2026-11-13'), false);
  assert.equal(canRegisterReservation(checkedIn, 'check-in', '2026-11-12'), false);
  for (const day of ['2026-11-11', '2026-11-13']) {
    assert.equal(canRegisterReservation(reservation, 'check-in', day), false);
  }
  assert.equal(canRegisterReservation(checkedIn, 'check-out', '2026-11-14'), false);
  for (const status of ['CHECKED_OUT', 'CANCELLED', 'PENDING', 'UNKNOWN']) {
    assert.equal(canRegisterReservation({ ...reservation, status }, 'check-in', '2026-11-12'), false);
    assert.equal(canRegisterReservation({ ...reservation, status }, 'check-out', '2026-11-13'), false);
  }
  assert.equal(canRegisterReservation({ ...reservation, id: undefined }, 'check-in', '2026-11-12'), false);
  assert.equal(canRegisterReservation({ ...reservation, checkIn: 'bad-date' }, 'check-in', '2026-11-12'), false);
  assert.equal(canRegisterReservation({ ...checkedIn, checkOut: 'bad-date' }, 'check-out', '2026-11-13'), false);
});

test('resuelve rutas móviles sin duplicar el prefijo de la URL base', () => {
  assert.equal(reservationActionPath(21, 'check-in'), '/api/mobile/reservations/21/check-in');
  assert.equal(reservationActionPath(21, 'check-out', '/calendar'), '/reservations/21/check-out');
  assert.equal(reservationActionPath(21, 'check-in', '/calendar/'), '/reservations/21/check-in');
  assert.throws(() => reservationActionPath(0, 'check-in'));
  assert.throws(() => reservationActionPath(21, 'check-in', '/unknown'));
});
