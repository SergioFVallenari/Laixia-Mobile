import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export function BiometricSettings() {
  const { biometricAvailable, biometricEnabled, biometricBusy, toggleBiometrics } = useAuth();
  const { colors } = useTheme();
  const [error, setError] = useState('');
  if (Platform.OS === 'web') return null;
  async function toggle() {
    setError('');
    try { await toggleBiometrics(); }
    catch (e) { setError(e instanceof Error && e.message.startsWith('Configurá') ? e.message : 'No se pudo cambiar la protección. Si cancelaste la verificación, podés volver a intentar.'); }
  }
  return <View style={s.wrapper}>
    <Pressable accessibilityRole="switch" accessibilityLabel="Ingresar con huella o biometría" accessibilityState={{ checked: biometricEnabled, disabled: biometricBusy }} disabled={biometricBusy} onPress={toggle} style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[s.icon, { backgroundColor: colors.light }]}><Ionicons name="finger-print-outline" size={23} color={colors.primary} /></View>
      <View style={s.text}><Text style={[s.title, { color: colors.ink }]}>Ingresar con huella</Text><Text style={[s.description, { color: colors.muted }]}>{biometricEnabled ? 'Protección biométrica activada' : biometricAvailable ? 'Protegé tu sesión en este dispositivo' : 'Configurá biometría en los ajustes del dispositivo'}</Text></View>
      {biometricBusy ? <ActivityIndicator color={colors.primary} /> : <View style={[s.toggle, { backgroundColor: biometricEnabled ? colors.button : colors.border, alignItems: biometricEnabled ? 'flex-end' : 'flex-start' }]}><View style={s.thumb} /></View>}
    </Pressable>
    {biometricEnabled && <Text style={[s.notice, { color: colors.muted }]}>El sistema también puede pedir verificación al guardar o renovar tu sesión protegida.</Text>}
    {!!error && <Text accessibilityRole="alert" style={[s.error, { color: colors.error }]}>{error}</Text>}
  </View>;
}

const s = StyleSheet.create({
  wrapper: { marginTop: 18 }, card: { flexDirection: 'row', alignItems: 'center', gap: 11, padding: 14, borderWidth: 1, borderRadius: 16 },
  icon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, text: { flex: 1 }, title: { fontSize: 13, fontWeight: '700' }, description: { fontSize: 10, lineHeight: 16, marginTop: 4 },
  toggle: { width: 42, height: 26, borderRadius: 13, justifyContent: 'center', padding: 3 }, thumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' }, error: { fontSize: 11, lineHeight: 18, marginTop: 8 }, notice: { fontSize: 10, lineHeight: 16, marginTop: 7 },
});
