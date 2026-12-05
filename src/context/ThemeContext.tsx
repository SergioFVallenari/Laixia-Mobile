import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { themeColors, type ThemeColors, type ThemeMode } from '../theme';

const storageKey = 'laixia.theme';

async function readMode(): Promise<string | null> {
  return Platform.OS === 'web' ? localStorage.getItem(storageKey) : SecureStore.getItemAsync(storageKey);
}

async function saveMode(mode: ThemeMode) {
  if (Platform.OS === 'web') localStorage.setItem(storageKey, mode);
  else await SecureStore.setItemAsync(storageKey, mode);
}

const ThemeContext = createContext<{
  colors: ThemeColors;
  mode: ThemeMode;
  loading: boolean;
  saving: boolean;
  toggleTheme: () => Promise<void>;
} | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<ThemeMode>('light');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    readMode().then(value => setMode(value === 'dark' ? 'dark' : 'light'))
      .catch(() => setMode('light')).finally(() => setLoading(false));
  }, []);

  async function toggleTheme() {
    if (saving || loading) return;
    const next = mode === 'light' ? 'dark' : 'light';
    setSaving(true);
    try {
      await saveMode(next);
      setMode(next);
    } finally { setSaving(false); }
  }

  return <ThemeContext.Provider value={{ colors: themeColors(mode), mode, loading, saving, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('Falta ThemeProvider');
  return context;
}
