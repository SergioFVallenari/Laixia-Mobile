interface Storage {
  get: (key: string, protectedValue: boolean) => Promise<string | null>;
  set: (key: string, value: string, protectedValue: boolean) => Promise<void>;
  remove: (key: string, protectedValue: boolean) => Promise<void>;
}

// A separate protected key/service avoids reusing the unprotected Keystore alias.
// The flag is only a routing hint: unlocking always reads the protected value.
export function createSessionVault(key: string, storage: Storage, options: { activationAuthenticatesOnWrite?: boolean } = {}) {
  const protectedKey = `${key}.biometric`;
  const flag = `${key}.biometric.enabled`;
  let enabled = false;

  async function initialize() {
    enabled = await storage.get(flag, false) === '1';
    return enabled;
  }

  async function clear() {
    // Do not disable the flag until both credential copies have been removed.
    await storage.remove(key, false);
    await storage.remove(protectedKey, true);
    await storage.remove(flag, false);
    enabled = false;
  }

  async function read() {
    const value = await storage.get(enabled ? protectedKey : key, enabled);
    if (enabled && value) await storage.remove(key, false);
    return value;
  }

  async function write(value: string | null) {
    if (value === null) return clear();
    await storage.set(enabled ? protectedKey : key, value, enabled);
    if (enabled) await storage.remove(key, false);
  }

  async function enable(value: string) {
    if (enabled) return;
    let protectedSaved = false;
    let flagSaved = false;
    try {
      await storage.set(protectedKey, value, true);
      protectedSaved = true;
      // Android already authenticates the protected write. On iOS, creation may
      // not prompt, so a protected read is needed to confirm the opt-in.
      if (!options.activationAuthenticatesOnWrite && await storage.get(protectedKey, true) !== value) throw new Error('No se pudo verificar la sesión protegida.');
      await storage.set(flag, '1', false);
      flagSaved = true;
      enabled = true;
      await storage.remove(key, false);
    } catch (error) {
      if (flagSaved) await clear();
      else if (protectedSaved) await storage.remove(protectedKey, true);
      throw error;
    }
  }

  async function disable() {
    if (!enabled) return;
    // Cancellation must leave the original protected session intact.
    const value = await storage.get(protectedKey, true);
    if (!value) throw new Error('La sesión protegida ya no está disponible. Iniciá sesión con contraseña.');
    try {
      await storage.set(key, value, false);
      await storage.remove(protectedKey, true);
      await storage.remove(flag, false);
      enabled = false;
    } catch (error) {
      // Fail closed instead of leaving a readable credential copy after failure.
      await clear();
      throw error;
    }
  }

  return { initialize, read, write, enable, disable, clear, isEnabled: () => enabled };
}
