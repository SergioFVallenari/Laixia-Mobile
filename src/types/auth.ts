export interface Company {
  id: number;
  name: string;
  role: string;
}

export interface AuthUser {
  id: number;
  username: string;
  role: string;
  name: string | null;
  email: string | null;
  companyId: number;
  companyName: string;
}

export interface AuthSession {
  selectionToken: string | null;
  token: string | null;
  tokenType: string | null;
  expiresAt: string | number | null;
  refreshToken: string | null;
  refreshExpiresAt: string | null;
  companies: Company[];
  selectedCompanyId: number | null;
  user: AuthUser | null;
}

export interface CompanyLogin {
  token: string;
  tokenType: string;
  expiresAt: string | number;
  refreshToken: string | null;
  refreshExpiresAt: string | null;
  user: AuthUser;
}
