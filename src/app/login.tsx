import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useAuth } from '../context/AuthContext';
import { DEMO_EMAIL, DEMO_PASSWORD, isDemo } from '../services/api';
import { loginColors as colors } from '../theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  async function submit() {
    if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setError('Ingresá un email válido y tu contraseña.'); return;
    }
    setBusy(true); setError('');
    try { await signIn(email.trim(), password); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos iniciar sesión.'); }
    finally { setBusy(false); }
  }
  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.container}>
          <View style={s.brand}><View style={s.logo}><Text style={s.logoLetter}>L</Text></View><View><Text style={s.brandName}>Laixia</Text><Text style={s.brandDescription}>Gestión hotelera</Text></View></View>
          <View style={s.hero}><Text style={s.eyebrow}>TU HOTEL, EN SINTONÍA</Text><Text style={s.title}>Cada gran estadía{ '\n' }empieza acá.</Text><Text style={s.subtitle}>Tu disponibilidad, tus habitaciones y tu día.{ '\n' }Todo en un mismo lugar.</Text></View>
          <LinearGradient colors={[colors.panelStart, colors.panelEnd]} style={s.card}>
            <Text style={s.cardTitle}>Bienvenido de nuevo</Text><Text style={s.subtitle}>Ingresá a tu espacio de gestión.</Text>
            <Text style={s.label}>Email</Text>
            <View style={[s.inputRow, focused === 'email' && s.inputFocused]}><Ionicons name="mail-outline" size={19} color={colors.muted} /><TextInput accessibilityLabel="Email" style={s.input} placeholder="nombre@tuhotel.com" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!busy} selectionColor={colors.focus} onFocus={() => setFocused('email')} onBlur={() => setFocused(null)} /></View>
            <Text style={s.label}>Contraseña</Text>
            <View style={[s.inputRow, focused === 'password' && s.inputFocused]}><Ionicons name="lock-closed-outline" size={19} color={colors.muted} /><TextInput accessibilityLabel="Contraseña" style={s.input} placeholder="Tu contraseña" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} secureTextEntry={!visible} autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!busy} onSubmitEditing={submit} returnKeyType="go" selectionColor={colors.focus} onFocus={() => setFocused('password')} onBlur={() => setFocused(null)} /><Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} onPress={() => setVisible(!visible)} hitSlop={10}><Ionicons name={visible ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.muted} /></Pressable></View>
            {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
            <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={({ pressed }) => [s.buttonWrapper, (busy || pressed) && { opacity: 0.7 }]}><LinearGradient colors={[colors.buttonStart, colors.buttonEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.button}>{busy ? <ActivityIndicator color={colors.text} /> : <><Text style={s.buttonText}>Iniciar sesión</Text><Ionicons name="arrow-forward" size={19} color={colors.text} /></>}</LinearGradient></Pressable>
          </LinearGradient>
          {isDemo && <View style={s.demo}><Text style={s.demoTitle}>Explorá el modo demo</Text><Text selectable style={s.demoText}>{DEMO_EMAIL} · {DEMO_PASSWORD}</Text><Pressable accessibilityRole="button" disabled={busy} onPress={() => { setEmail(DEMO_EMAIL); setPassword(DEMO_PASSWORD); }} style={{ paddingVertical: 12 }}><Text style={s.demoLink}>Completar credenciales →</Text></Pressable></View>}
          <Text style={s.footer}>Menos administración. Más hospitalidad.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background }, container: { flexGrow: 1, padding: 24, paddingTop: 32, maxWidth: 520, width: '100%', alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 }, logo: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center' }, logoLetter: { color: colors.text, fontSize: 28, fontWeight: '800' }, brandName: { fontSize: 29, fontWeight: '800', color: colors.text, letterSpacing: -1.5 }, brandDescription: { color: colors.muted, fontSize: 11, marginTop: 2 },
  hero: { paddingVertical: 38 }, eyebrow: { color: colors.link, fontSize: 10, fontWeight: '800', letterSpacing: 2, marginBottom: 16 }, title: { color: colors.text, fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: -1.1 }, subtitle: { color: colors.muted, fontSize: 14, lineHeight: 22, marginTop: 9 },
  card: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: 22 }, cardTitle: { fontSize: 21, fontWeight: '700', color: colors.text }, label: { fontSize: 13, fontWeight: '600', color: colors.text, marginTop: 23, marginBottom: 9 }, inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.input, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 13, minHeight: 52 }, inputFocused: { borderColor: colors.focus }, input: { flex: 1, paddingVertical: 15, color: colors.text, fontSize: 14 },
  buttonWrapper: { marginTop: 26, borderRadius: 12, overflow: 'hidden' }, button: { borderRadius: 12, minHeight: 54, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 12 }, buttonText: { color: colors.text, fontWeight: '700', fontSize: 15 }, error: { color: colors.error, marginTop: 14, lineHeight: 20 },
  demo: { padding: 18, marginTop: 22, borderRadius: 16, backgroundColor: colors.input, borderColor: colors.border, borderWidth: 1 }, demoTitle: { color: colors.text, fontWeight: '700', fontSize: 13 }, demoText: { color: colors.muted, marginTop: 8, fontSize: 12 }, demoLink: { color: colors.link, fontWeight: '600', fontSize: 12 }, footer: { textAlign: 'center', color: colors.legal, fontSize: 12, marginTop: 30, marginBottom: 15 },
});
