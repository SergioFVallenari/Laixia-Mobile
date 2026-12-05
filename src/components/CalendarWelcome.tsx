import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme';

interface Props {
  name: string;
  companyName?: string;
  ready: boolean;
  error: string;
  loading: boolean;
  leaving: boolean;
  onRetry: () => void;
  onSignOut: () => void;
  onHidden: () => void;
}

export function CalendarWelcome({ name, companyName, ready, error, loading, leaving, onRetry, onSignOut, onHidden }: Props) {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);
  const [opacity] = useState(() => new Animated.Value(1));
  const [pulse] = useState(() => new Animated.Value(1));
  const [reduceMotion, setReduceMotion] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const nativeDriver = Platform.OS !== 'web';

  useEffect(() => {
    const timer = setTimeout(() => setMinimumElapsed(true), 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduceMotion(value);
    }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (reduceMotion || ready || error) { pulse.setValue(1); return; }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 0.45, duration: 1000, useNativeDriver: nativeDriver, isInteraction: false }),
      Animated.timing(pulse, { toValue: 1, duration: 1000, useNativeDriver: nativeDriver, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [pulse, reduceMotion, ready, error, nativeDriver]);

  useEffect(() => {
    if (!ready || !minimumElapsed) return;
    const fade = Animated.timing(opacity, {
      toValue: 0, duration: reduceMotion ? 0 : 500, useNativeDriver: nativeDriver,
    });
    fade.start(({ finished }) => { if (finished) onHidden(); });
    return () => fade.stop();
  }, [ready, minimumElapsed, reduceMotion, opacity, nativeDriver, onHidden]);

  return <Animated.View style={[s.overlay, { opacity }]} accessibilityViewIsModal>
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content} bounces={false}>
        <View style={s.brand}><Image source={require('../../assets/icon.png')} style={s.icon} /><Text style={s.brandName}>Laixia</Text></View>
        <View style={s.hero}>
          <View style={s.sparkle}><Ionicons name="sparkles-outline" size={30} color={colors.primary} /></View>
          <Text accessibilityRole="header" style={s.greeting}>Bienvenido{name ? ',' : ''}</Text>
          {!!name && <Text style={s.name}>{name}</Text>}
          <Text style={s.description}>Todo listo para una gran estadía.</Text>
          {!!companyName && <View style={s.company}><Ionicons name="business-outline" size={15} color={colors.primary} /><Text style={s.companyName}>{companyName}</Text></View>}
        </View>
        {error ? <View style={s.errorBox}>
          <Ionicons name="cloud-offline-outline" size={28} color={colors.error} />
          <Text style={s.errorTitle}>No pudimos cargar tu calendario</Text>
          <Text accessibilityRole="alert" style={s.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" disabled={loading || leaving} onPress={onRetry} style={({ pressed }) => [s.retry, (pressed || loading || leaving) && { opacity: 0.6 }]}><Ionicons name="refresh-outline" size={17} color={colors.white} /><Text style={s.retryText}>Volver a intentar</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={loading || leaving} onPress={onSignOut} style={s.signOut}><Text style={s.signOutText}>{leaving ? 'Cerrando sesión…' : 'Cerrar sesión'}</Text></Pressable>
        </View> : <View style={s.progress} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={colors.primary} accessibilityLabel="Cargando calendario" />
          <Animated.Text style={[s.loadingText, { opacity: pulse }]}>{ready ? 'Tu calendario está listo' : 'Preparando tu calendario…'}</Animated.Text>
          <Text style={s.footnote}>Habitaciones, reservas y disponibilidad</Text>
        </View>}
      </ScrollView>
    </SafeAreaView>
  </Animated.View>;
}

const styles = (colors: ThemeColors) => StyleSheet.create({
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, backgroundColor: colors.background }, safe: { flex: 1 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 28, maxWidth: 520, alignSelf: 'center', width: '100%' },
  brand: { alignItems: 'center', gap: 10, marginBottom: 38 }, icon: { width: 72, height: 72, borderRadius: 20 }, brandName: { color: colors.ink, fontSize: 24, fontWeight: '800', letterSpacing: -1 },
  hero: { width: '100%', alignItems: 'center' }, sparkle: { backgroundColor: colors.light, width: 62, height: 62, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginBottom: 23 },
  greeting: { color: colors.muted, fontSize: 21, fontWeight: '500', textAlign: 'center' }, name: { color: colors.ink, fontSize: 32, lineHeight: 40, fontWeight: '800', letterSpacing: -1, marginTop: 8, textAlign: 'center' },
  description: { color: colors.muted, fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 14 }, company: { backgroundColor: colors.light, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 9, marginTop: 20, maxWidth: '100%' }, companyName: { color: colors.primary, fontSize: 12, fontWeight: '600', flexShrink: 1 },
  progress: { alignItems: 'center', marginTop: 45, gap: 13 }, loadingText: { color: colors.primary, fontSize: 13, fontWeight: '600', textAlign: 'center' }, footnote: { color: colors.muted, fontSize: 10, textAlign: 'center' },
  errorBox: { width: '100%', alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 20, marginTop: 28 },
  errorTitle: { color: colors.ink, fontSize: 15, fontWeight: '700', textAlign: 'center', marginTop: 12 }, errorText: { color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 8 },
  retry: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 9, backgroundColor: colors.button, minHeight: 46, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12, marginTop: 18 }, retryText: { color: colors.white, fontSize: 13, fontWeight: '700' },
  signOut: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, marginTop: 5 }, signOutText: { color: colors.muted, fontSize: 12 },
});
