import { createContext, useCallback, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { isDemo, login, loginCompany, logoutMobileSession, refreshMobileSession } from '../services/api';
import type { AuthSession, AuthUser, Company } from '../types/auth';
import { restoreSession } from '../utils/auth';
import { createSessionManager } from '../utils/session';
import { biometricsAvailable, sessionVault } from '../services/biometrics';
import { shouldLockBiometrics } from '../utils/biometricLock';

const key = isDemo ? 'estadia.demo.mobile.session.v2' : 'estadia.api.mobile.session.v2';

const AuthContext = createContext<{
  token: string | null; loading: boolean;
  pendingSelection: boolean;
  companies: Company[];
  selectedCompany: Company | null;
  user: AuthUser | null;
  selectCompany: (id: number) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  runAuthenticated: <T>(operation: (token: string) => Promise<T>) => Promise<T>;
  biometricAvailable: boolean;
  biometricEnabled: boolean;
  biometricBusy: boolean;
  locked: boolean;
  obscured: boolean;
  lockError: string;
  unlock: () => Promise<void>;
  toggleBiometrics: () => Promise<void>;
} | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [vault] = useState(() => sessionVault(key));
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [obscured, setObscured] = useState(false);
  const [lockError, setLockError] = useState('');
  const lockedRef = useRef(false);
  const obscuredRef = useRef(false);
  const busyRef = useRef(false);
  const activeRequests = useRef(new Set<Promise<unknown>>());
  const [manager] = useState(() => createSessionManager({
    write: async value => {
      await vault.write(value ? JSON.stringify(value) : null);
      if (!value) {
        setLocked(false); setBiometricEnabled(false);
      }
    }, changed: setSession, refresh: refreshMobileSession, revoke: logoutMobileSession,
  }));
  const restoration = useRef<Promise<void> | null>(null);
  useEffect(() => {
    let mounted = true;
    restoration.current ??= (async () => {
      const protectedSession = await vault.initialize();
      setBiometricEnabled(protectedSession);
      if (protectedSession) {
        lockedRef.current = true;
        setLocked(true);
        return;
      }
      const value = await vault.read();
      if (value) manager.restore(restoreSession(JSON.parse(value)));
    })().catch(() => manager.clear().catch(() => undefined));
    void restoration.current.finally(() => { if (mounted) setLoading(false); });
    void biometricsAvailable().then(value => { if (mounted) setBiometricAvailable(value); }).catch(() => undefined);
    return () => { mounted = false; };
  }, [manager, vault]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let backgroundedAt: number | null = null;
    const subscription = AppState.addEventListener('change', state => {
      if (!vault.isEnabled()) return;
      if (state === 'background') {
        backgroundedAt ??= Date.now();
        obscuredRef.current = true; setObscured(true);
      } else if (state === 'active') {
        if (!busyRef.current && shouldLockBiometrics(true, backgroundedAt, Date.now())) {
          lockedRef.current = true; setLocked(true);
        }
        backgroundedAt = null;
        obscuredRef.current = false; setObscured(false);
      }
    });
    return () => subscription.remove();
  }, [vault]);
  const signIn = useCallback(async (email: string, password: string) => {
    if (lockedRef.current || busyRef.current) throw new Error('Desbloqueá la app o elegí ingresar con contraseña.');
    const value = await login(email, password);
    await manager.install(value);
  }, [manager]);
  const selectCompany = useCallback(async (id: number) => {
    if (!session?.companies.some(company => company.id === id)) throw new Error('No tenés acceso a este hotel.');
    if (!session.selectionToken) throw new Error('Volvé a iniciar sesión para seleccionar un hotel.');
    const result = await loginCompany(id, session.selectionToken);
    const value = { ...session, ...result, user: { ...result.user, companyName: result.user.companyName || session.companies.find(company => company.id === id)!.name }, selectionToken: null, selectedCompanyId: id };
    await manager.install(value);
  }, [session, manager]);
  const signOut = useCallback(async () => {
    const wasLocked = lockedRef.current;
    lockedRef.current = false;
    try { await manager.signOut(); }
    catch (error) { lockedRef.current = wasLocked; throw error; }
    setLockError('');
  }, [manager]);
  const runAuthenticated = useCallback(<T,>(operation: (token: string) => Promise<T>) => {
    if (lockedRef.current || obscuredRef.current || busyRef.current) return Promise.reject<T>(new Error('Desbloqueá Laixia para continuar.'));
    const request = manager.run(operation);
    activeRequests.current.add(request);
    void request.finally(() => activeRequests.current.delete(request)).catch(() => undefined);
    return request;
  }, [manager]);

  const unlock = useCallback(async () => {
    if (busyRef.current || obscuredRef.current) return;
    busyRef.current = true; setBiometricBusy(true); setLockError('');
    try {
      await Promise.allSettled([...activeRequests.current]);
      const value = await vault.read();
      if (!value) throw new Error('La sesión protegida no está disponible. Ingresá con contraseña y activá la biometría nuevamente.');
      const restored = restoreSession(JSON.parse(value));
      if (!restored.token || !restored.selectedCompanyId) throw new Error('Iniciá sesión con contraseña para continuar.');
      manager.restore(restored);
      // A biometric match cannot extend server-side expiration or authorization.
      await manager.run(async () => undefined);
      lockedRef.current = false; setLocked(false);
    } catch (error) {
      if (!manager.snapshot() && !vault.isEnabled()) lockedRef.current = false;
      setLockError(error instanceof Error && error.message.startsWith('La sesión protegida') ? error.message : 'No se pudo desbloquear. Podés reintentar o ingresar con contraseña.');
    } finally { busyRef.current = false; setBiometricBusy(false); }
  }, [vault, manager]);

  const toggleBiometrics = useCallback(async () => {
    if (busyRef.current || lockedRef.current || obscuredRef.current) return;
    busyRef.current = true; setBiometricBusy(true);
    try {
      await Promise.allSettled([...activeRequests.current]);
      if (vault.isEnabled()) await vault.disable();
      else {
        if (!await biometricsAvailable()) throw new Error('Configurá una huella o biometría segura en los ajustes del dispositivo.');
        // Obtain a fresh pair before migrating, while the plain session is active.
        await manager.run(async () => undefined);
        const current = manager.snapshot();
        if (!current?.token || !current.refreshToken) throw new Error('Volvé a iniciar sesión para activar el ingreso con huella.');
        await vault.enable(JSON.stringify(current));
      }
      setBiometricEnabled(vault.isEnabled());
    } catch (error) {
      setBiometricEnabled(vault.isEnabled());
      throw error;
    } finally { busyRef.current = false; setBiometricBusy(false); }
  }, [vault, manager]);
  const selectedCompany = session?.companies.find(company => company.id === session.selectedCompanyId) ?? null;
  return <AuthContext.Provider value={{ token: session?.token ?? null, pendingSelection: !!session?.selectionToken, companies: session?.companies ?? [], selectedCompany, user: session?.user ?? null, loading, signIn, signOut, selectCompany, runAuthenticated, biometricAvailable, biometricEnabled, biometricBusy, locked, obscured, lockError, unlock, toggleBiometrics }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('Falta AuthProvider');
  return context;
}
