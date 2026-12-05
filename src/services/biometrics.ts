import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { createSessionVault } from '../utils/sessionVault';

export async function biometricsAvailable() {
  if (Platform.OS === 'web') return false;
  const [hardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync(),
  ]);
  return hardware && enrolled && SecureStore.canUseBiometricAuthentication();
}

export function sessionVault(key: string) {
  const protectedOptions = {
    requireAuthentication: true,
    keychainService: `${key}.biometric.service`,
    authenticationPrompt: 'Desbloqueá tu sesión de Laixia',
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  };
  return createSessionVault(key, {
    get: async (name, protectedValue) => Platform.OS === 'web'
      ? sessionStorage.getItem(name)
      : SecureStore.getItemAsync(name, protectedValue ? protectedOptions : undefined),
    set: async (name, value, protectedValue) => {
      if (Platform.OS === 'web') {
        if (protectedValue) throw new Error('La biometría no está disponible en web.');
        sessionStorage.setItem(name, value);
      } else await SecureStore.setItemAsync(name, value, protectedValue ? protectedOptions : undefined);
    },
    remove: async (name, protectedValue) => {
      if (Platform.OS === 'web') sessionStorage.removeItem(name);
      else await SecureStore.deleteItemAsync(name, protectedValue ? protectedOptions : undefined);
    },
  }, { activationAuthenticatesOnWrite: Platform.OS === 'android' });
}
