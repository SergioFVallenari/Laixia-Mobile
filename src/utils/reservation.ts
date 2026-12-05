import { dateKey, parseDate } from './calendar.ts';
import type { Reservation } from '../types/calendar.ts';

export type ReservationAction = 'check-in' | 'check-out';

export function canRegisterReservation(reservation: Reservation, action: ReservationAction, today = dateKey(new Date())): boolean {
  return typeof reservation.id === 'number' && Number.isSafeInteger(reservation.id) && reservation.id > 0 &&
    reservationDate(action === 'check-in' ? reservation.checkIn : reservation.checkOut) === today &&
    reservation.status === (action === 'check-in' ? 'RESERVED' : 'CHECKED_IN');
}

export function reservationActionPath(id: number, action: ReservationAction, calendarPath = '/api/mobile/calendar'): string {
  if (!Number.isSafeInteger(id) || id <= 0 || !['check-in', 'check-out'].includes(action)) throw new Error('Reserva o acción inválida.');
  if (!/\/calendar\/?$/.test(calendarPath)) throw new Error('La ruta del calendario no permite resolver la ruta de reservas.');
  return calendarPath.replace(/\/calendar\/?$/, `/reservations/${id}/${action}`);
}

export function reservationText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export function reservationDate(value: unknown): string | null {
  const text = reservationText(value);
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) && dateKey(parseDate(text)) === text ? text : null;
}

export function reservationNights(checkIn: unknown, checkOut: unknown): number | null {
  const start = reservationDate(checkIn);
  const end = reservationDate(checkOut);
  if (!start || !end || end <= start) return null;
  const utc = (day: string) => { const [y, m, d] = day.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return (utc(end) - utc(start)) / 86400000;
}

export function reservationAmount(value: unknown): string | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(\.\d+)?$/.test(value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0
    ? number.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : null;
}
