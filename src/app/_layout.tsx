import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { LaunchSplash } from '../components/LaunchSplash';
import { BiometricLockScreen } from '../components/BiometricLockScreen';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync().catch(() => undefined);

function Navigator() {
  const { token, selectedCompany, pendingSelection, loading, locked, obscured } = useAuth();
  const { colors, loading: themeLoading } = useTheme();
  const [splashFinished, setSplashFinished] = useState(false);
  const finishSplash = useCallback(() => setSplashFinished(true), []);
  if (!splashFinished) return <><StatusBar style="light" /><LaunchSplash ready={!loading && !themeLoading} onFinish={finishSplash} /></>;
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} pointerEvents={locked || obscured ? 'none' : 'auto'} aria-hidden={locked || obscured} accessibilityElementsHidden={locked || obscured} importantForAccessibility={locked || obscured ? 'no-hide-descendants' : 'auto'}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Protected guard={!!token && !!selectedCompany}><Stack.Screen name="index" /></Stack.Protected>
          <Stack.Protected guard={pendingSelection}><Stack.Screen name="select-hotel" /></Stack.Protected>
          <Stack.Protected guard={!token && !pendingSelection}><Stack.Screen name="login" /></Stack.Protected>
        </Stack>
      </View>
      {(locked || obscured) && <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, zIndex: 100 }} accessibilityViewIsModal><BiometricLockScreen /></View>}
    </View>
  );
}

function SessionStatusBar() {
  const { token, loading, locked, obscured } = useAuth();
  const { mode, loading: themeLoading } = useTheme();
  const isDark = mode === 'dark' || (!loading && !themeLoading && !token && !locked && !obscured);
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return <ThemeProvider><AuthProvider><SessionStatusBar /><Navigator /></AuthProvider></ThemeProvider>;
}
