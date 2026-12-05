import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const roleLabels: Record<string, string> = { OWNER: 'Propietario', ADMIN: 'Administrador', STAFF: 'Personal' };

export default function SelectHotelScreen() {
  const { companies, selectCompany, signOut } = useAuth();
  const { colors } = useTheme();
  const [busy, setBusy] = useState<number | 'logout' | null>(null);
  const [error, setError] = useState('');

  async function choose(id: number) {
    if (busy !== null) return;
    setBusy(id); setError('');
    try { await selectCompany(id); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos ingresar al hotel. Intentá nuevamente.'); }
    finally { setBusy(null); }
  }

  async function logout() {
    if (busy !== null) return;
    setBusy('logout'); setError('');
    try { await signOut(); }
    catch { setError('No pudimos borrar la sesión guardada. Intentá nuevamente.'); }
    finally { setBusy(null); }
  }

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={s.container}>
        <View style={s.header}>
          <Text style={[s.brand, { color: colors.ink }]}>Laixia</Text>
          <Pressable accessibilityRole="button" disabled={busy !== null} onPress={logout} style={s.logout}>
            <Text style={{ color: colors.primary }}>Cerrar sesión</Text>
          </Pressable>
        </View>
        <View style={[s.heroIcon, { backgroundColor: colors.light }]}><Ionicons name="business-outline" size={32} color={colors.primary} /></View>
        <Text style={[s.title, { color: colors.ink }]}>Seleccioná tu hotel</Text>
        <Text style={[s.subtitle, { color: colors.muted }]}>¿Dónde vas a trabajar hoy? Elegí un hotel para continuar.</Text>
        <View style={s.list}>
          {companies.map(company => (
            <Pressable key={company.id} accessibilityRole="button" accessibilityLabel={`Ingresar a ${company.name}, ${roleLabels[company.role] ?? company.role}`} accessibilityState={{ disabled: busy !== null, busy: busy === company.id }} disabled={busy !== null} onPress={() => choose(company.id)} style={({ pressed }) => [s.hotel, { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed || (busy !== null && busy !== company.id) ? 0.6 : 1 }]}>
              <View style={[s.hotelIcon, { backgroundColor: colors.light }]}><Ionicons name="bed-outline" size={23} color={colors.primary} /></View>
              <View style={s.hotelInfo}><Text style={[s.hotelName, { color: colors.ink }]}>{company.name}</Text><Text style={[s.role, { color: colors.muted }]}>{roleLabels[company.role] ?? company.role}</Text></View>
              {busy === company.id ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="chevron-forward" size={20} color={colors.muted} />}
            </Pressable>
          ))}
          {!companies.length && <Text style={[s.subtitle, { color: colors.muted }]}>Tu cuenta todavía no tiene hoteles asignados. Contactá al administrador o iniciá sesión con otra cuenta.</Text>}
        </View>
        {!!error && <Text accessibilityRole="alert" style={[s.error, { color: colors.error }]}>{error}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 }, container: { flexGrow: 1, padding: 24, maxWidth: 560, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 44 },
  brand: { fontSize: 29, fontWeight: '800', letterSpacing: -1.5 }, logout: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  heroIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -1 }, subtitle: { fontSize: 14, lineHeight: 23, marginTop: 12 },
  list: { gap: 14, marginTop: 32 }, hotel: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 18, padding: 18, minHeight: 90 },
  hotelIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, hotelInfo: { flex: 1 },
  hotelName: { fontSize: 17, fontWeight: '700' }, role: { fontSize: 13, marginTop: 6 }, error: { marginTop: 20, lineHeight: 22 },
});
