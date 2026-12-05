import { demoCalendar } from '../data/demo';
import { calendarMonthPath, dateKey, dateRange, monthRange, validateCalendar } from '../utils/calendar';
import { mobileAuthPath, validateCompanyLogin, validateLogin } from '../utils/auth';
import type { AuthSession, CompanyLogin } from '../types/auth';
import { reservationActionPath, type ReservationAction } from '../utils/reservation';

export const isDemo = process.env.EXPO_PUBLIC_DEMO_MODE !== 'false';
export const DEMO_EMAIL = 'demo@estadia.app';
export const DEMO_PASSWORD = 'Demo1234!';

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function request(path: string, options: RequestInit = {}, parseJson = true): Promise<unknown> {
  const base = process.env.EXPO_PUBLIC_API_URL;
  if (!base) throw new Error('Configurá EXPO_PUBLIC_API_URL para conectar el servidor.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`, {
      ...options, signal: controller.signal,
      headers: { 'Content-Type': 'application/json','X-GH-CSRF': '1', ...options.headers },
    });
    if (!response.ok) throw new ApiError(response.status === 401 ? 'La sesión venció o las credenciales son incorrectas.' : 'No pudimos completar la solicitud. Intentá nuevamente.', response.status);
    if (!parseJson) return null;
    const body = await response.text();
    return body.trim() ? JSON.parse(body) : null;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new Error('No pudimos conectar con el servidor. Revisá tu conexión y la URL de la API.');
  } finally { clearTimeout(timeout); }
}

export async function login(email: string, password: string): Promise<AuthSession> {
  if (isDemo) {
    if (email.toLowerCase() !== DEMO_EMAIL || password !== DEMO_PASSWORD) throw new Error('Usá las credenciales demo indicadas abajo.');
    return validateLogin({ token: 'estadia-demo-session', companies: [
      { id: 1, name: 'Hotel demo', role: 'OWNER' },
      { id: 2, name: 'Posada demo', role: 'OWNER' },
    ] });
  }
  const response = await request(process.env.EXPO_PUBLIC_LOGIN_PATH || '/api/mobile/auth/login', {
    method: 'POST', body: JSON.stringify({ email, password }),
  });
  return validateLogin(response);
}

export async function loginCompany(companyId: number, token: string): Promise<CompanyLogin> {
  if (isDemo) return validateCompanyLogin({ data: {
    token: 'estadia-demo-company-session', tokenType: 'Bearer', expiresAt: new Date(Date.now() + 86400000).toISOString(), refreshToken: 'd'.repeat(64), refreshExpiresAt: new Date(Date.now() + 30 * 86400000).toISOString(), user: {
    id: 1, username: 'demo', role: 'OWNER', name: 'Usuario demo', email: DEMO_EMAIL,
    companyId, companyName: companyId === 1 ? 'Hotel demo' : 'Posada demo',
  } } }, companyId);
  const response = await request(process.env.EXPO_PUBLIC_LOGIN_COMPANY_PATH || '/auth/login/company', {
    method: 'POST', body: JSON.stringify({ companyId, token }),
  });
  return validateCompanyLogin(response, companyId);
}

export async function refreshMobileSession(refreshToken: string, companyId: number, companyName: string): Promise<CompanyLogin> {
  if (isDemo) return validateCompanyLogin({ data: {
    token: 'estadia-demo-company-session', tokenType: 'Bearer', expiresAt: new Date(Date.now() + 86400000).toISOString(),
    refreshToken: 'd'.repeat(64), refreshExpiresAt: new Date(Date.now() + 30 * 86400000).toISOString(),
    user: { id: 1, username: 'demo', role: 'OWNER', name: 'Usuario demo', email: DEMO_EMAIL, companyId, companyName },
  } }, companyId, companyName);
  const path = mobileAuthPath('refresh', process.env.EXPO_PUBLIC_LOGIN_COMPANY_PATH || '/api/mobile/auth/login/company');
  return validateCompanyLogin(await request(path, { method: 'POST', body: JSON.stringify({ refreshToken }) }), companyId, companyName);
}

export async function logoutMobileSession(refreshToken: string): Promise<void> {
  if (isDemo) return;
  const path = mobileAuthPath('logout', process.env.EXPO_PUBLIC_LOGIN_COMPANY_PATH || '/api/mobile/auth/login/company');
  await request(path, { method: 'POST', body: JSON.stringify({ refreshToken }) }, false);
}

export async function getCalendar(token: string, month = dateKey(new Date()).slice(0, 7)) {
  if (isDemo) {
    const { from, to } = monthRange(month);
    const days = dateRange(from, to);
    return validateCalendar({ data: { from, to, days, rooms: demoCalendar.data.rooms.map(room => ({
      ...room, cells: days.map(() => ({ status: 'AVAILABLE', reservations: [] })),
    })) } });
  }
  const path = calendarMonthPath(process.env.EXPO_PUBLIC_CALENDAR_PATH || '/api/mobile/calendar', month);
  return validateCalendar(await request(path, {
    headers: { Authorization: `Bearer ${token}` },
  }));
}

export async function registerReservation(token: string, id: number, action: ReservationAction): Promise<void> {
  const path = reservationActionPath(id, action, process.env.EXPO_PUBLIC_CALENDAR_PATH || '/api/mobile/calendar');
  if (!token.trim()) throw new Error('Se requiere una sesión activa.');
  if (isDemo) throw new Error('El registro de entrada y salida no está disponible en modo demo.');
  await request(path, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }, false);
}
