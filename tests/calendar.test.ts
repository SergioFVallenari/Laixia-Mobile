import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calendarMonthPath, cellFor, dateKey, dateRange, displayCells, monthDays, monthRange, parseDate, shiftMonth, statusInfo, validateCalendar } from '../src/utils/calendar.ts';

function fixture() {
  const days = dateRange('2026-10-26', '2026-12-06');
  return { data: { from: days[0], to: days[41], days, rooms: [{ id: 4, number: '1', name: 'test', typeName: 'test', capacity: 2, maxExtraBeds: 0, cells: days.map(() => ({ status: 'AVAILABLE', reservations: [] })) }] } };
}

test('el ejemplo contiene 42 días inclusivos y 42 celdas disponibles', () => {
  const data = validateCalendar(fixture());
  assert.equal(data.days.length, 42);
  assert.equal(data.rooms[0].cells.length, 42);
  assert.ok(data.rooms[0].cells.every(cell => cell.status === 'AVAILABLE'));
});

test('noviembre 2026 muestra semanas de lunes a domingo', () => {
  const days = monthDays('2026-11');
  assert.equal(days.length, 42);
  assert.equal(days[0], '2026-10-26');
  assert.equal(days[41], '2026-12-06');
});

test('relaciona cada fecha con el índice de su celda', () => {
  const data = validateCalendar(fixture());
  data.rooms[0].cells[18].status = 'BLOCKED';
  assert.equal(cellFor(data, data.rooms[0], '2026-11-13')?.status, 'BLOCKED');
  assert.equal(cellFor(data, data.rooms[0], '2026-12-07'), undefined);
  assert.equal(cellFor(data, undefined, '2026-11-13'), undefined);
});

test('conserva fechas locales y resuelve años bisiestos', () => {
  assert.equal(dateKey(parseDate('2026-11-13')), '2026-11-13');
  assert.deepEqual(dateRange('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01']);
});

test('rechaza datos desalineados, fechas inválidas y repetidas', () => {
  const response = fixture();
  response.data.rooms[0].cells.pop();
  assert.throws(() => validateCalendar(response));
  assert.throws(() => validateCalendar({ data: { ...fixture().data, from: '2026-02-30' } }));
  const repeated = fixture();
  repeated.data.days[1] = repeated.data.days[0];
  assert.throws(() => validateCalendar(repeated));
  assert.throws(() => validateCalendar(null));
});

test('acepta calendarios vacíos y preserva estados desconocidos', () => {
  assert.equal(validateCalendar({ data: { from: '2026-11-01', to: '2026-11-30', days: [], rooms: [] } }).rooms.length, 0);
  assert.equal(statusInfo('MAINTENANCE').label, 'MAINTENANCE');
  assert.equal(statusInfo().label, 'Sin datos');
});

test('checkout sin entrada se muestra dividido aunque la celda venga disponible y vacía', () => {
  const data = validateCalendar(fixture());
  const room = data.rooms[0];
  const reservation = { id: 5, status: 'CHECKED_OUT', checkIn: '2026-11-10', checkOut: '2026-11-11' };
  room.cells[data.days.indexOf('2026-11-10')] = { status: 'OCCUPIED', reservations: [reservation] };
  const cells = displayCells(data, room);
  assert.equal(cells.get('2026-11-10')?.status, 'OCCUPIED');
  assert.equal(cells.get('2026-11-11')?.status, 'CHECKOUT');
  assert.deepEqual(cells.get('2026-11-11')?.reservations, [reservation]);
  assert.equal(cells.get('2026-11-12')?.status, 'AVAILABLE');
  assert.equal(room.cells[data.days.indexOf('2026-11-11')].status, 'AVAILABLE');
});

test('salida y entrada el mismo día conserva ambas reservas sin duplicarlas', () => {
  const data = validateCalendar(fixture());
  const room = data.rooms[0];
  const leaving = { id: 3, status: 'RESERVED', checkIn: '2026-11-19', checkOut: '2026-11-20' };
  const arriving = { id: 7, status: 'RESERVED', checkIn: '2026-11-20', checkOut: '2026-11-22' };
  room.cells[data.days.indexOf('2026-11-19')] = { status: 'OCCUPIED', reservations: [leaving] };
  room.cells[data.days.indexOf('2026-11-20')] = { status: 'TURNOVER', reservations: [leaving, arriving] };
  room.cells[data.days.indexOf('2026-11-21')] = { status: 'OCCUPIED', reservations: [arriving] };
  const cells = displayCells(data, room);
  assert.equal(cells.get('2026-11-20')?.status, 'TURNOVER');
  assert.deepEqual(cells.get('2026-11-20')?.reservations, [leaving, arriving]);
  assert.equal(cells.get('2026-11-22')?.status, 'CHECKOUT');
  assert.equal(cells.get('2026-11-22')?.reservations.length, 1);
});

test('infiere recambio, respeta bloqueos y no crea salidas de reservas canceladas', () => {
  const data = validateCalendar(fixture());
  const room = data.rooms[0];
  room.cells[data.days.indexOf('2026-11-10')] = { status: 'OCCUPIED', reservations: [
    { id: 1, checkIn: '2026-11-10', checkOut: '2026-11-11' },
    { id: 2, status: 'CANCELLED', checkIn: '2026-11-10', checkOut: '2026-11-12' },
  ] };
  room.cells[data.days.indexOf('2026-11-11')] = { status: 'OCCUPIED', reservations: [
    { id: 3, checkIn: '2026-11-11', checkOut: '2026-11-13' },
  ] };
  room.cells[data.days.indexOf('2026-11-13')].status = 'BLOCKED';
  const cells = displayCells(data, room);
  assert.equal(cells.get('2026-11-11')?.status, 'TURNOVER');
  assert.equal(cells.get('2026-11-12')?.status, 'AVAILABLE');
  assert.equal(cells.get('2026-11-13')?.status, 'BLOCKED');
  assert.equal(cells.has('2026-12-07'), false);
  assert.equal(displayCells(data, undefined).size, 0);
});

test('rango mensual inclusivo para meses cortos, largos y febrero bisiesto', () => {
  assert.deepEqual(monthRange('2026-11'), { from: '2026-11-01', to: '2026-11-30' });
  assert.deepEqual(monthRange('2026-12'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(monthRange('2026-02'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(monthRange('2028-02'), { from: '2028-02-01', to: '2028-02-29' });
  for (const value of ['', '2026-13', '2026-00', '2026-2', 'invalid']) assert.throws(() => monthRange(value));
});

test('navega entre meses y años sin depender del rango recibido', () => {
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2028-03', -1), '2028-02');
});

test('envía from y to sin duplicar parámetros ni cambiar otros filtros', () => {
  assert.equal(calendarMonthPath('/calendar', '2026-11'), '/calendar?from=2026-11-01&to=2026-11-30');
  const path = calendarMonthPath('/api/mobile/calendar?companyId=19&from=old&to=old', '2028-02');
  const params = new URLSearchParams(path.split('?')[1]);
  assert.equal(params.get('companyId'), '19');
  assert.deepEqual(params.getAll('from'), ['2028-02-01']);
  assert.deepEqual(params.getAll('to'), ['2028-02-29']);
});
