import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { ApiError, getCalendar, isDemo, registerReservation } from '../services/api';
import type { CalendarCell, CalendarData, Reservation } from '../types/calendar';
import { displayCells, dateKey, monthDays, parseDate, shiftMonth, statusInfo } from '../utils/calendar';
import type { ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';
import { CalendarSplitBackground } from '../components/CalendarSplitBackground';
import { CalendarDayDetail } from '../components/CalendarDayDetail';
import { canRegisterReservation, type ReservationAction } from '../utils/reservation';
import { CalendarWelcome } from '../components/CalendarWelcome';
import { BiometricSettings } from '../components/BiometricSettings';
import { createLatestRequest } from '../utils/latestRequest';

const weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const today = () => dateKey(new Date());
const longDate = (day: string) => parseDate(day).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });

export default function CalendarScreen() {
  const { selectedCompany, user, signOut, runAuthenticated, biometricBusy } = useAuth();
  const { colors, mode, saving: savingTheme, toggleTheme } = useTheme();
  const s = useMemo(() => createStyles(colors), [colors]);
  const [calendar, setCalendar] = useState<{ month: string; data: CalendarData } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roomId, setRoomId] = useState<number | null>(null);
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const requestedMonth = useRef(month);
  const [requests] = useState(createLatestRequest);
  const data = calendar?.month === month ? calendar.data : null;
  const [leaving, setLeaving] = useState(false);
  const [currentDay, setCurrentDay] = useState(today);
  const [registering, setRegistering] = useState<{ id: number; action: ReservationAction } | null>(null);
  const registrationLock = useRef(false);
  const [registrationMessage, setRegistrationMessage] = useState('');
  const [welcomeVisible, setWelcomeVisible] = useState(true);
  const hideWelcome = useCallback(() => setWelcomeVisible(false), []);

  useEffect(() => {
    const timer = setInterval(() => setCurrentDay(today()), 30000);
    return () => clearInterval(timer);
  }, []);

  const load = useCallback(async (targetMonth = requestedMonth.current) => {
    const isLatest = requests.start();
    try {
      const result = await runAuthenticated(token => getCalendar(token, targetMonth));
      if (!isLatest() || requestedMonth.current !== targetMonth) return;
      setError('');
      setCalendar({ month: targetMonth, data: result });
      setRoomId(previous => result.rooms.some(room => room.id === previous) ? previous : result.rooms[0]?.id ?? null);
      const initial = targetMonth === today().slice(0, 7) ? today() : `${targetMonth}-01`;
      setSelected(previous => result.days.includes(previous) ? previous : initial);
    } catch (e) {
      if (!isLatest() || requestedMonth.current !== targetMonth) return;
      if (e instanceof ApiError && e.status === 401) {
        await signOut().catch(() => undefined);
      } else setError(e instanceof Error ? e.message : 'No pudimos cargar el calendario.');
    } finally { if (isLatest() && requestedMonth.current === targetMonth) setLoading(false); }
  }, [runAuthenticated, signOut, requests]);

  // Synchronize the selected month with the API and invalidate obsolete requests.
  useEffect(() => {
    // This synchronizes external data; render updates happen after the request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(month);
    return () => requests.invalidate();
  }, [load, month, requests]);

  function refresh() {
    setLoading(true);
    setError('');
    void load();
  }

  async function register(reservation: Reservation, action: ReservationAction) {
    if (registrationLock.current) return;
    if (!canRegisterReservation(reservation, action)) {
      setError(action === 'check-in' ? 'La entrada requiere que el check-in sea hoy y que la reserva esté confirmada.' : 'La salida requiere que el check-out sea hoy y que la entrada ya esté registrada.');
      return;
    }
    const id = reservation.id as number;
    registrationLock.current = true;
    setRegistering({ id, action });
    setRegistrationMessage(''); setError('');
    try {
      await runAuthenticated(token => registerReservation(token, id, action));
      const status = action === 'check-in' ? 'CHECKED_IN' : 'CHECKED_OUT';
      // Preserve the confirmed status even if the subsequent refresh fails.
      setCalendar(previous => previous ? { ...previous, data: { ...previous.data, rooms: previous.data.rooms.map(room => ({
        ...room, cells: room.cells.map(cell => ({ ...cell, reservations: cell.reservations.map(item => item.id === id ? { ...item, status } : item) })),
      })) } } : previous);
      setRegistrationMessage(action === 'check-in' ? 'Entrada registrada correctamente.' : 'Salida registrada correctamente.');
      setLoading(true);
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await signOut().catch(() => undefined);
      else setError(e instanceof Error ? e.message : 'No pudimos registrar la acción.');
    } finally {
      registrationLock.current = false;
      setRegistering(null);
    }
  }

  const room = data?.rooms.find(item => item.id === roomId);
  const overview = data ?? calendar?.data;
  const overviewRoom = overview?.rooms.find(item => item.id === roomId);
  const calendarCells = useMemo(() => data ? displayCells(data, room) : new Map<string, CalendarCell>(), [data, room]);
  const cell = calendarCells.get(selected);
  const days = useMemo(() => month ? monthDays(month) : [], [month]);
  const available = room?.cells.filter((item, index) => data?.days[index]?.startsWith(month) && item.status === 'AVAILABLE').length ?? 0;
  const monthCount = data?.days.filter(day => day.startsWith(month)).length ?? 0;

  function chooseMonth(next: string) {
    if (next === requestedMonth.current) return;
    requests.invalidate();
    requestedMonth.current = next;
    setLoading(true);
    setError('');
    setMonth(next);
    setSelected(next === today().slice(0, 7) ? today() : `${next}-01`);
    setRegistrationMessage('');
  }
  function moveMonth(offset: number) {
    chooseMonth(shiftMonth(requestedMonth.current, offset));
  }
  function goToday() {
    chooseMonth(today().slice(0, 7));
    setSelected(today());
  }
  async function logout() {
    setLeaving(true);
    try { await signOut(); }
    catch { setError('No se pudo borrar la sesión guardada. Intentá nuevamente antes de cerrar la app.'); }
    finally { setLeaving(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView pointerEvents={welcomeVisible ? 'none' : 'auto'} aria-hidden={welcomeVisible} importantForAccessibility={welcomeVisible ? 'no-hide-descendants' : 'auto'} contentContainerStyle={s.container} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />}>
        <View style={s.header}>
          <View style={s.brand}><View style={s.logo}><Text style={s.logoLetter}>L</Text></View><View><Text style={s.brandName}>Laixia</Text><Text style={s.brandDescription}>Gestión hotelera</Text></View></View>
          <View style={s.headerActions}>
            <Pressable accessibilityRole="switch" accessibilityLabel="Modo oscuro" accessibilityHint="Alterna entre el tema claro y oscuro" accessibilityState={{ checked: mode === 'dark', disabled: savingTheme }} disabled={savingTheme} onPress={() => { void toggleTheme().catch(() => setError('No pudimos guardar el tema. Intentá nuevamente.')); }} style={s.iconButton}><Ionicons name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={22} color={colors.ink} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar sesión" disabled={leaving || biometricBusy} onPress={logout} style={s.iconButton}><Ionicons name="log-out-outline" size={22} color={colors.ink} /></Pressable>
          </View>
        </View>
        <View style={s.heading}><View style={{ flex: 1 }}><Text style={s.eyebrow}>TU DÍA, DE UN VISTAZO</Text><Text style={s.title}>Calendario</Text></View><View style={s.badge}><View style={s.dot} /><Text style={s.badgeText}>{isDemo ? 'Modo demo' : 'Tu hotel'}</Text></View></View>
        <Text style={s.subtitle}>{selectedCompany?.name} · Un espacio para cada próxima estadía.</Text>
        <BiometricSettings />
        {!!error && <View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{error}</Text><Pressable accessibilityRole="button" disabled={loading} onPress={refresh} style={{ paddingTop: 12 }}><Text style={s.link}>Reintentar →</Text></Pressable></View>}
        {overview && <>
          <View style={s.summary}>
            <View style={s.summaryIcon}><Ionicons name="calendar-outline" size={26} color={colors.primary} /></View>
            <View style={{ flex: 1 }}><Text style={s.summaryLabel}>DISPONIBILIDAD DEL MES</Text><Text style={s.summaryValue}>{data ? available : '—'}<Text style={s.summaryUnit}> / {data ? monthCount : '—'} días disponibles</Text></Text><Text style={s.summaryFoot}>{overviewRoom ? `Habitación ${overviewRoom.number} · ${overviewRoom.capacity} huéspedes` : 'Seleccioná una habitación'}</Text></View>
          </View>
          <View style={s.sectionHeader}><Text style={s.sectionTitle}>Tus habitaciones</Text><Text style={s.small}>{overview.rooms.length} en total</Text></View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.roomList}>
            {overview.rooms.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.id === roomId }} onPress={() => setRoomId(item.id)} style={[s.roomChip, item.id === roomId && s.roomChipActive]}><Ionicons name="bed-outline" size={18} color={item.id === roomId ? 'white' : colors.muted} /><Text style={[s.roomChipText, item.id === roomId && { color: 'white' }]}>Hab. {item.number}</Text></Pressable>)}
          </ScrollView>
          {!overview.rooms.length && <Text style={s.subtitle}>Todavía no hay habitaciones para mostrar.</Text>}
        </>}
          <View style={s.calendar}>
            <View style={s.monthHeader}>
              <View style={{ flex: 1 }}><Text style={s.monthTitle}>{parseDate(`${month}-01`).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })}</Text><Pressable accessibilityRole="button" disabled={leaving || biometricBusy || !!registering} onPress={goToday} style={{ paddingTop: 8, paddingBottom: 5 }}><Text style={s.link}>Ir a hoy</Text></Pressable></View>
              <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" disabled={leaving || biometricBusy || !!registering} onPress={() => moveMonth(-1)} style={s.arrow}><Ionicons name="chevron-back" size={19} color={colors.ink} /></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" disabled={leaving || biometricBusy || !!registering} onPress={() => moveMonth(1)} style={s.arrow}><Ionicons name="chevron-forward" size={19} color={colors.ink} /></Pressable>
            </View>
            {loading && <View style={s.monthLoading}><ActivityIndicator size="small" color={colors.primary} /><Text accessibilityLiveRegion="polite" style={s.small}>Cargando disponibilidad del mes…</Text></View>}
            <View style={s.week}>{weekdays.map((day, index) => <Text key={index} style={s.weekDay}>{day}</Text>)}</View>
            <View style={s.grid}>
              {days.map(day => {
                const item = calendarCells.get(day);
                const info = statusInfo(item?.status, colors);
                const split = item?.status === 'CHECKOUT' || item?.status === 'TURNOVER';
                const active = day === selected;
                const inMonth = day.startsWith(month);
                return <View key={day} style={s.daySlot}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${longDate(day)}, ${info.label}`} accessibilityState={{ selected: active, disabled: !item }} disabled={!item} onPress={() => setSelected(day)} style={[s.day, { backgroundColor: item ? info.background : 'transparent' }, !inMonth && { opacity: 0.42 }]}>
                    {split && <CalendarSplitBackground turnover={item.status === 'TURNOVER'} colors={colors} />}
                    <Text style={[s.dayNumber, { color: item ? (split ? colors.ink : info.color) : colors.disabled }]}>{parseDate(day).getDate()}</Text>
                    {item && <View style={[s.dayDot, { backgroundColor: info.color }]} />}
                    {day === today() && <View style={s.todayMark} />}
                    {active && <View pointerEvents="none" style={s.selectionOutline} />}
                  </Pressable>
                </View>;
              })}
            </View>
            <View style={s.legend}>
              {['AVAILABLE', 'OCCUPIED'].map(value => { const info = statusInfo(value, colors); return <View key={value} style={s.legendItem}><View style={[s.dot, { backgroundColor: info.color }]} /><Text style={s.legendText}>{info.label}</Text></View>; })}
              <View style={s.legendItem}><View style={s.legendTurnover}><View style={s.legendDiagonal} /></View><Text style={s.legendText}>Entrada y salida</Text></View>
            </View>
          </View>
        {data && <>
          <View style={s.sectionHeader}><Text style={s.sectionTitle}>Detalle del día</Text><Ionicons name="information-circle-outline" size={19} color={colors.muted} /></View>
          {!!registrationMessage && <Text accessibilityRole="alert" style={{ color: colors.success, marginBottom: 12, lineHeight: 20 }}>{registrationMessage}</Text>}
          <CalendarDayDetail day={selected} room={room} cell={cell} today={currentDay} registering={registering} actionsDisabled={loading || leaving || isDemo || biometricBusy} onRegister={register} />
          <View style={s.range}><Ionicons name="sync-outline" size={14} color={colors.muted} /><Text style={s.rangeText}>Datos del {parseDate(data.from).toLocaleDateString('es-AR')} al {parseDate(data.to).toLocaleDateString('es-AR')}</Text></View>
          <Text style={s.footer}>Deslizá hacia abajo para actualizar</Text>
        </>}
      </ScrollView>
      {welcomeVisible && <CalendarWelcome name={user?.name?.trim() || user?.username?.trim() || ''} companyName={selectedCompany?.name} ready={!!data && !loading} error={data ? '' : error} loading={loading} leaving={leaving} onRetry={refresh} onSignOut={logout} onHidden={hideWelcome} />}
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  monthLoading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 12 },
  legendTurnover: { width: 14, height: 14, borderRadius: 3, backgroundColor: colors.errorLight, overflow: 'hidden' },
  legendDiagonal: { position: 'absolute', top: 6, left: -3, width: 20, height: 2, backgroundColor: colors.error, transform: [{ rotate: '-45deg' }] },
  selectionOutline: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 10, borderWidth: 2, borderColor: colors.primary },
  headerActions: { flexDirection: 'row', gap: 8 },
  logoLetter: { color: colors.white, fontSize: 25, fontWeight: '800' },
  brandDescription: { color: colors.muted, fontSize: 10, marginTop: 2 },
  safe: { flex: 1, backgroundColor: colors.background }, container: { padding: 22, paddingTop: 15, paddingBottom: 35, maxWidth: 650, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }, brand: { flexDirection: 'row', gap: 9, alignItems: 'center' }, logo: { backgroundColor: colors.brand, width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, brandName: { color: colors.ink, fontSize: 25, letterSpacing: -1, fontWeight: '800' }, iconButton: { width: 44, height: 44, borderRadius: 14, borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 }, eyebrow: { color: colors.muted, letterSpacing: 1.5, fontSize: 9, fontWeight: '700', marginBottom: 8 }, title: { fontSize: 32, letterSpacing: -1, fontWeight: '700', color: colors.ink }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 8 }, badge: { backgroundColor: colors.light, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', gap: 6, alignItems: 'center', borderRadius: 20 }, badgeText: { color: colors.primary, fontSize: 10, fontWeight: '600' }, dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary },
  summary: { backgroundColor: colors.light, borderRadius: 18, padding: 18, marginTop: 25, flexDirection: 'row', gap: 14, alignItems: 'center' }, summaryIcon: { backgroundColor: colors.surface, width: 49, height: 55, borderRadius: 13, alignItems: 'center', justifyContent: 'center' }, summaryLabel: { color: colors.summaryText, letterSpacing: 1, fontSize: 8, fontWeight: '700' }, summaryValue: { color: colors.summaryText, fontSize: 30, fontWeight: '700', marginTop: 5 }, summaryUnit: { fontSize: 12, fontWeight: '500' }, summaryFoot: { color: colors.summaryText, fontSize: 10, marginTop: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 13 }, sectionTitle: { fontSize: 15, color: colors.ink, fontWeight: '700' }, small: { fontSize: 11, color: colors.muted, lineHeight: 18 }, roomList: { gap: 9, paddingBottom: 3 }, roomChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 17, minHeight: 44, borderWidth: 1, borderColor: colors.border }, roomChipActive: { backgroundColor: colors.button, borderColor: colors.button }, roomChipText: { fontSize: 12, fontWeight: '600', color: colors.ink },
  calendar: { marginTop: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22, padding: 15 }, monthHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 3, marginBottom: 16 }, monthTitle: { fontSize: 18, fontWeight: '700', color: colors.ink, textTransform: 'capitalize' }, link: { color: colors.primary, fontSize: 11, fontWeight: '600' }, arrow: { width: 38, height: 42, backgroundColor: colors.background, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, disabled: { opacity: 0.25 }, week: { flexDirection: 'row', marginBottom: 8 }, weekDay: { width: '14.285714%', textAlign: 'center', color: colors.muted, fontSize: 10, fontWeight: '600', paddingVertical: 5 }, grid: { flexDirection: 'row', flexWrap: 'wrap' }, daySlot: { width: '14.285714%', padding: 3 }, day: { minHeight: 39, aspectRatio: 0.95, borderRadius: 10, justifyContent: 'center', alignItems: 'center', gap: 4 }, dayNumber: { fontSize: 13, fontWeight: '600' }, dayDot: { width: 3, height: 3, borderRadius: 2 }, selectedDay: { backgroundColor: colors.button, opacity: 1 }, todayMark: { position: 'absolute', top: 4, right: 4, width: 5, height: 5, borderRadius: 3, borderWidth: 1, borderColor: colors.primary },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingTop: 17, marginTop: 11, borderTopWidth: 1, borderColor: colors.border }, legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 }, legendText: { color: colors.muted, fontSize: 9 },
  range: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 25 }, rangeText: { color: colors.muted, fontSize: 10 }, footer: { textAlign: 'center', color: colors.muted, marginTop: 10, fontSize: 10 }, errorBox: { backgroundColor: colors.errorLight, padding: 16, borderRadius: 12, marginTop: 20 }, error: { color: colors.error, fontSize: 13, lineHeight: 20 },
});
