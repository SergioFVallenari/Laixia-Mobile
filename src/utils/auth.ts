import type { AuthSession, AuthUser, Company, CompanyLogin } from '../types/auth.ts';

export function validateLogin(value: unknown): AuthSession {
  const response = value as { data?: unknown } | null;
  const data = (response?.data ?? value) as { token?: unknown; companies?: unknown } | null;
  if (typeof data?.token !== 'string' || !data.token.trim()) {
    throw new Error('El login no devolvió un token válido. Revisá el contrato de la API.');
  }
  if (!Array.isArray(data.companies) || !data.companies.every((company: Company) =>
    company && Number.isSafeInteger(company.id) && company.id > 0 &&
    typeof company.name === 'string' && company.name.trim() &&
    typeof company.role === 'string' && company.role.trim()
  ) || new Set(data.companies.map((company: Company) => company.id)).size !== data.companies.length) {
    throw new Error('El login no devolvió una lista de hoteles válida. Revisá el contrato de la API.');
  }
  return {
    selectionToken: data.token,
    token: null,
    tokenType: null,
    expiresAt: null,
    refreshToken: null,
    refreshExpiresAt: null,
    companies: data.companies.map(({ id, name, role }: Company) => ({ id, name, role })),
    selectedCompanyId: null,
    user: null,
  };
}

export function restoreSession(value: unknown): AuthSession {
  const stored = value as AuthSession | null;
  if (!stored) throw new Error('Sesión inválida.');
  const session = validateLogin({ token: stored.selectionToken ?? stored.token, companies: stored.companies });
  if (stored.selectedCompanyId === null && stored.selectionToken) return session;
  if (!session.companies.some(company => company.id === stored.selectedCompanyId)) throw new Error('Hotel inválido.');
  const result = validateCompanyLogin({ data: stored }, stored.selectedCompanyId!, session.companies.find(company => company.id === stored.selectedCompanyId)?.name);
  return { ...session, ...result, selectionToken: null, selectedCompanyId: result.user.companyId };
}

export function validateCompanyLogin(value: unknown, companyId: number, companyName?: string): CompanyLogin {
  const response = value as { data?: unknown } | null;
  const data = response?.data as (Partial<CompanyLogin> & { accessToken?: unknown }) | null;
  const token = data?.accessToken ?? data?.token;
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('La API no devolvió data.token. Verificá que estés usando /api/mobile/auth/login/company y no la ruta web.');
  }
  if (!data || typeof data.tokenType !== 'string' || data.tokenType.toLowerCase() !== 'bearer' ||
    !((typeof data.expiresAt === 'string' && Number.isFinite(Date.parse(data.expiresAt))) ||
      (typeof data.expiresAt === 'number' && Number.isFinite(data.expiresAt) && data.expiresAt > 0))) {
    throw new Error('La API no devolvió tokenType o expiresAt válidos.');
  }
  const user = data?.user as Partial<AuthUser> | null;
  if (!user || !Number.isSafeInteger(user.id) || (user.id ?? 0) <= 0 || user.companyId !== companyId ||
    !['username', 'role'].every(key => {
      const field = user[key as keyof AuthUser];
      return typeof field === 'string' && !!field.trim();
    }) || ![user.name, user.email].every(field => field === null || field === undefined || typeof field === 'string')) {
    throw new Error('La API no devolvió un usuario válido para el hotel seleccionado.');
  }
  const validUser: AuthUser = {
    id: user.id!, username: user.username!, role: user.role!, name: user.name ?? null,
    email: user.email ?? null, companyId, companyName: typeof user.companyName === 'string' && user.companyName.trim() ? user.companyName : companyName ?? '',
  };
  const refreshToken = data.refreshToken ?? null;
  const refreshExpiresAt = data.refreshExpiresAt ?? null;
  if ((refreshToken !== null && (typeof refreshToken !== 'string' || !/^[A-Za-z0-9_-]{64}$/.test(refreshToken))) ||
    (refreshToken !== null && (typeof refreshExpiresAt !== 'string' || !Number.isFinite(Date.parse(refreshExpiresAt)))) ||
    (refreshToken === null && refreshExpiresAt !== null)) throw new Error('La API devolvió credenciales de renovación inválidas.');
  return { token, tokenType: data.tokenType, expiresAt: data.expiresAt, refreshToken, refreshExpiresAt, user: validUser };
}

export function expirationTime(value: string | number | null): number {
  if (typeof value === 'string') return Date.parse(value);
  return typeof value === 'number' ? (value < 1e12 ? value * 1000 : value) : 0;
}

export function mobileAuthPath(action: 'refresh' | 'logout', companyLoginPath = '/api/mobile/auth/login/company'): string {
  if (!companyLoginPath.endsWith('/auth/login/company')) throw new Error('Revisá la ruta de autenticación móvil.');
  return companyLoginPath.replace(/\/login\/company$/, `/${action}`);
}
