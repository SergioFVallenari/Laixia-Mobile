import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme';
import { shouldAutoUnlock } from '../utils/biometricLock';

export function BiometricLockScreen() {
  const { biometricBusy, locked, obscured, lockError, unlock, signOut } = useAuth();
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const disabled = biometricBusy || obscured || leaving;
  const autoAttempted = useRef(false);

  useEffect(() => {
    // The privacy cover is also mounted on short trips to the background; it
    // must not trigger authentication unless the session actually became locked.
    if (!shouldAutoUnlock({ locked, obscured, busy: biometricBusy || leaving, attempted: autoAttempted.current })) return;
    autoAttempted.current = true;
    void unlock();
    // Do not reset on cancellation or prompt-related AppState transitions:
    // retrying is an explicit action until a new lock-screen cycle is mounted.
  }, [locked, obscured, biometricBusy, leaving, unlock]);

  async function passwordLogin() {
    if (disabled) return;
    setLeaving(true); setError('');
    try { await signOut(); }
    catch { setError('No pudimos borrar la sesión guardada. Volvé a intentar.'); }
    finally { setLeaving(false); }
  }

  return <SafeAreaView style={s.safe}>
    <ScrollView contentContainerStyle={s.container} bounces={false}>
      <Image source={require('../../assets/icon.png')} style={s.logo} />
      <Text style={s.brand}>Laixia</Text>
      <View style={s.fingerprint}><Ionicons name="finger-print-outline" size={56} color={colors.primary} /></View>
      <Text accessibilityRole="header" style={s.title}>Tu espacio, protegido</Text>
      <Text style={s.description}>Desbloqueá con tu huella o biometría para continuar.</Text>
      <View style={s.privacy}><Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} /><Text style={s.privacyText}>Tu sesión permanece protegida en este dispositivo</Text></View>
      {!!(error || lockError) && !obscured && <Text accessibilityRole="alert" style={s.error}>{error || lockError}</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: biometricBusy }} disabled={disabled} onPress={() => { void unlock(); }} style={({ pressed }) => [s.button, (disabled || pressed) && { opacity: 0.6 }]}>
        {biometricBusy ? <ActivityIndicator color={colors.white} /> : <Ionicons name="finger-print-outline" size={23} color={colors.white} />}
        <Text style={s.buttonText}>{biometricBusy ? 'Verificando…' : 'Reintentar desbloqueo'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={disabled} onPress={passwordLogin} style={s.password}><Text style={s.passwordText}>{leaving ? 'Cerrando sesión…' : 'Ingresar con contraseña'}</Text></Pressable>
      <Text style={s.footer}>La contraseña vuelve a validar tu cuenta.{ '\n' }No se guarda en el dispositivo.</Text>
    </ScrollView>
  </SafeAreaView>;
}

const styles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background }, container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 28, maxWidth: 500, alignSelf: 'center', width: '100%' },
  logo: { width: 60, height: 60, borderRadius: 18 }, brand: { color: colors.ink, fontSize: 25, fontWeight: '800', letterSpacing: -1, marginTop: 10 },
  fingerprint: { width: 112, height: 112, borderRadius: 36, backgroundColor: colors.light, alignItems: 'center', justifyContent: 'center', marginTop: 40, marginBottom: 25 },
  title: { color: colors.ink, fontSize: 25, fontWeight: '700', letterSpacing: -0.5, textAlign: 'center' }, description: { color: colors.muted, fontSize: 14, lineHeight: 23, textAlign: 'center', marginTop: 12 },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 18 }, privacyText: { color: colors.muted, fontSize: 10, flexShrink: 1, lineHeight: 16 },
  error: { color: colors.error, textAlign: 'center', fontSize: 12, lineHeight: 20, marginTop: 20 },
  button: { width: '100%', minHeight: 54, padding: 14, marginTop: 30, borderRadius: 14, backgroundColor: colors.button, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  password: { minHeight: 48, padding: 14, marginTop: 8 }, passwordText: { color: colors.primary, fontSize: 13, fontWeight: '600' }, footer: { color: colors.muted, textAlign: 'center', fontSize: 10, lineHeight: 17, marginTop: 20 },
});
