import type { CalendarCell, CalendarData, Reservation, Room } from '../types/calendar.ts';
import { colors as lightColors, type ThemeColors } from '../theme.ts';

export function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function dateRange(from: string, to: string): string[] {
  const days: string[] = [];
  const cursor = parseDate(from);
  const end = parseDate(to);
  while (cursor <= end) {
    days.push(dateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export function monthDays(month: string): string[] {
  const first = parseDate(`${month}-01`);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(start);
    day.setDate(start.getDate() + index);
    return dateKey(day);
  });
}

export function monthRange(month: string): { from: string; to: string } {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Mes inválido.');
  const first = parseDate(`${month}-01`);
  if (dateKey(first) !== `${month}-01`) throw new Error('Mes inválido.');
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0, 12);
  return { from: `${month}-01`, to: dateKey(last) };
}

export function shiftMonth(month: string, offset: number): string {
  const { from } = monthRange(month);
  const date = parseDate(from);
  date.setMonth(date.getMonth() + offset);
  const next = dateKey(date).slice(0, 7);
  monthRange(next);
  return next;
}

export function calendarMonthPath(path: string, month: string): string {
  const { from, to } = monthRange(month);
  const [pathname, query = ''] = path.split('?');
  const params = new URLSearchParams(query);
  params.set('from', from);
  params.set('to', to);
  return `${pathname}?${params.toString()}`;
}

export function cellFor(data: CalendarData, room: Room | undefined, day: string): CalendarCell | undefined {
  const index = data.days.indexOf(day);
  return index < 0 ? undefined : room?.cells[index];
}

// Checkout reservations are often absent from that day's API cell. Index them
// across the whole room once, without changing the server's availability data.
export function displayCells(data: CalendarData, room: Room | undefined): Map<string, CalendarCell> {
  const result = new Map<string, CalendarCell>();
  if (!room) return result;
  const departures = new Map<string, Map<string, Reservation>>();
  for (const cell of room.cells) {
    for (const reservation of cell.reservations) {
      if (typeof reservation.checkOut !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(reservation.checkOut) ||
        ['CANCELLED', 'CANCELED', 'NO_SHOW'].includes(String(reservation.status))) continue;
      const key = String(reservation.id ?? reservation.code ?? JSON.stringify(reservation));
      const entries = departures.get(reservation.checkOut) ?? new Map<string, Reservation>();
      entries.set(key, reservation);
      departures.set(reservation.checkOut, entries);
    }
  }
  data.days.forEach((day, index) => {
    const cell = room.cells[index];
    const leaving = [...(departures.get(day)?.values() ?? [])];
    if (!leaving.length || !['AVAILABLE', 'OCCUPIED', 'RESERVED', 'BOOKED', 'TURNOVER'].includes(cell.status)) {
      result.set(day, cell);
      return;
    }
    const occupiedAfterCheckout = cell.status !== 'AVAILABLE' || cell.reservations.some(reservation =>
      typeof reservation.checkIn === 'string' && typeof reservation.checkOut === 'string' &&
      reservation.checkIn <= day && reservation.checkOut > day &&
      !['CANCELLED', 'CANCELED', 'NO_SHOW'].includes(String(reservation.status))
    );
    const reservations = new Map<string, Reservation>();
    for (const reservation of [...leaving, ...cell.reservations]) {
      reservations.set(String(reservation.id ?? reservation.code ?? JSON.stringify(reservation)), reservation);
    }
    result.set(day, { status: occupiedAfterCheckout ? 'TURNOVER' : 'CHECKOUT', reservations: [...reservations.values()] });
  });
  return result;
}

export function statusInfo(status?: string, colors: ThemeColors = lightColors) {
  switch (status) {
    case 'AVAILABLE': return { label: 'Disponible', color: colors.success, background: colors.successLight };
    case 'RESERVED':
    case 'OCCUPIED':
    case 'BOOKED': return { label: 'Ocupada', color: colors.error, background: colors.errorLight };
    case 'CHECKOUT': return { label: 'Salida · luego disponible', color: colors.error, background: colors.errorLight };
    case 'TURNOVER': return { label: 'Salida y entrada', color: colors.error, background: colors.errorLight };
    case 'BLOCKED': return { label: 'Bloqueada', color: colors.muted, background: colors.border };
    default: return { label: status || 'Sin datos', color: colors.muted, background: colors.background };
  }
}

export function validateCalendar(value: unknown): CalendarData {
  const fail = () => { throw new Error('La respuesta del calendario no tiene el formato esperado.'); };
  if (!value || typeof value !== 'object' || !('data' in value)) return fail();
  const data = value.data as CalendarData;
  const validDate = (date: unknown): date is string => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && dateKey(parseDate(date)) === date;
  if (!data || !validDate(data.from) || !validDate(data.to) || data.from > data.to || !Array.isArray(data.days) || !Array.isArray(data.rooms)) return fail();
  if (data.days.some(day => !validDate(day) || day < data.from || day > data.to) || new Set(data.days).size !== data.days.length) return fail();
  for (const room of data.rooms) {
    if (!room || typeof room.id !== 'number' || typeof room.number !== 'string' || typeof room.name !== 'string' || typeof room.typeName !== 'string' || typeof room.capacity !== 'number' || typeof room.maxExtraBeds !== 'number' || !Array.isArray(room.cells) || room.cells.length !== data.days.length) return fail();
    if (room.cells.some(cell => !cell || typeof cell.status !== 'string' || !Array.isArray(cell.reservations) || cell.reservations.some(reservation => !reservation || typeof reservation !== 'object' || Array.isArray(reservation)))) return fail();
  }
  return data;
}
