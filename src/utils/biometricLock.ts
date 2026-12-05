export const BIOMETRIC_LOCK_DELAY = 60000;

export function shouldLockBiometrics(enabled: boolean, backgroundedAt: number | null, now: number) {
  return enabled && backgroundedAt !== null && now - backgroundedAt >= BIOMETRIC_LOCK_DELAY;
}

export function shouldAutoUnlock(state: { locked: boolean; obscured: boolean; busy: boolean; attempted: boolean }) {
  return state.locked && !state.obscured && !state.busy && !state.attempted;
}
