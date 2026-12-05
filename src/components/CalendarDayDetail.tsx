import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CalendarCell, Reservation, Room } from '../types/calendar';
import type { ThemeColors } from '../theme';
import { useTheme } from '../context/ThemeContext';
import { parseDate, statusInfo } from '../utils/calendar';
import { canRegisterReservation, reservationAmount, reservationDate, reservationNights, reservationText, type ReservationAction } from '../utils/reservation';

const statusLabels: Record<string, string> = {
  RESERVED: 'Confirmada', CHECKED_IN: 'En estadía', CHECKED_OUT: 'Finalizada',
  CANCELLED: 'Cancelada', CANCELED: 'Cancelada', NO_SHOW: 'No se presentó', PENDING: 'Pendiente',
};

function stayDate(value: unknown) {
  const day = reservationDate(value);
  return day ? parseDate(day).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }) : 'Sin fecha';
}

interface RegistrationProps {
  today: string;
  registering: { id: number; action: ReservationAction } | null;
  actionsDisabled: boolean;
  onRegister: (reservation: Reservation, action: ReservationAction) => Promise<void>;
}

export function CalendarDayDetail({ day, room, cell, ...registration }: { day: string; room?: Room; cell?: CalendarCell } & RegistrationProps) {
  const { colors } = useTheme();
  const s = useMemo(() => styles(colors), [colors]);
  const status = statusInfo(cell?.status, colors);
  const date = reservationDate(day);
  return (
    <View style={s.container}>
      <View style={s.overview}>
        <View style={s.dateTile}>
          <Text style={s.dateNumber}>{date ? parseDate(date).getDate() : '—'}</Text>
          <Text style={s.dateMonth}>{date ? parseDate(date).toLocaleDateString('es-AR', { month: 'short' }).replace('.', '') : ''}</Text>
        </View>
        <View style={s.grow}>
          <Text style={s.eyebrow}>{date ? parseDate(date).toLocaleDateString('es-AR', { weekday: 'long', year: 'numeric' }) : 'Día seleccionado'}</Text>
          <Text style={s.roomTitle}>{room ? `Habitación ${room.number}` : 'Sin habitación'}</Text>
          {room && <Text style={s.muted}>{room.name} · {room.typeName}</Text>}
        </View>
      </View>
      <View style={s.roomMeta}>
        <View style={[s.pill, { backgroundColor: status.background }]}>
          <View style={[s.dot, { backgroundColor: status.color }]} /><Text style={[s.pillText, { color: status.color }]}>{status.label}</Text>
        </View>
        {room && <View style={s.inline}><Ionicons name="people-outline" size={15} color={colors.muted} /><Text style={s.muted}>{room.capacity} huéspedes{room.maxExtraBeds > 0 ? ` · ${room.maxExtraBeds} camas extra` : ''}</Text></View>}
      </View>
      <View style={s.section}>
        <View style={s.inline}><Text style={s.sectionTitle}>Reservas del día</Text><View style={s.count}><Text style={s.countText}>{cell?.reservations.length ?? 0}</Text></View></View>
        {!!cell?.reservations.length && <Text style={s.muted}>Entrada y salida</Text>}
      </View>
      {!cell || !cell.reservations.length ? <View style={s.empty}>
        <View style={s.emptyIcon}><Ionicons name={cell?.status === 'AVAILABLE' ? 'checkmark-circle-outline' : 'calendar-outline'} size={26} color={colors.primary} /></View>
        <Text style={s.emptyTitle}>{!cell ? 'Sin información' : cell.status === 'AVAILABLE' ? 'Lugar para una nueva estadía' : 'Sin reservas asociadas'}</Text>
        <Text style={s.emptyText}>{!cell ? 'No hay datos para esta habitación y fecha.' : cell.status === 'AVAILABLE' ? 'Esta habitación está disponible para la fecha seleccionada.' : 'Consultá el estado de la habitación antes de asignarla.'}</Text>
      </View> : <View style={s.list}>{cell.reservations.map((reservation, index) => <ReservationCard key={String(reservation.id ?? reservation.code ?? index)} reservation={reservation} day={day} colors={colors} s={s} {...registration} />)}</View>}
    </View>
  );
}

function ReservationCard({ reservation, day, colors, s, today, registering, actionsDisabled, onRegister }: { reservation: Reservation; day: string; colors: ThemeColors; s: ReturnType<typeof styles> } & RegistrationProps) {
  const guest = reservationText(reservation.guestName) ?? 'Huésped sin nombre';
  const code = reservationText(reservation.code);
  const state = reservationText(reservation.status);
  const nights = reservationNights(reservation.checkIn, reservation.checkOut);
  const total = reservationAmount(reservation.totalAmount);
  const deposit = reservationAmount(reservation.depositRequired);
  const initials = guest.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const cancelled = ['CANCELLED', 'CANCELED', 'NO_SHOW'].includes(state ?? '');
  const stateColor = cancelled ? colors.error : state === 'CHECKED_IN' ? colors.success : colors.primary;
  const stateBackground = cancelled ? colors.errorLight : state === 'CHECKED_IN' ? colors.successLight : colors.light;
  const event = reservationDate(reservation.checkOut) === day ? 'Salida hoy' : reservationDate(reservation.checkIn) === day ? 'Entrada hoy' : null;

  return <View style={s.reservation}>
    <View style={s.guestRow}>
      <View style={s.avatar}><Text style={s.initials}>{initials}</Text></View>
      <View style={s.grow}><Text style={s.guestName}>{guest}</Text>{code && <Text selectable style={s.code}>{code}</Text>}</View>
    </View>
    <View style={s.badges}>
      <View style={[s.pill, { backgroundColor: stateBackground }]}><Text style={[s.pillText, { color: stateColor }]}>{state ? statusLabels[state] ?? state : 'Sin estado'}</Text></View>
      {event && <Text style={s.event}>{event}</Text>}
    </View>
    <View style={s.stay}>
      <View style={s.grow}><Text style={s.dateLabel}>ENTRADA</Text><Text style={s.stayDate}>{stayDate(reservation.checkIn)}</Text></View>
      <View style={s.nights}><Ionicons name="moon-outline" size={15} color={colors.primary} /><Text style={s.nightsText}>{nights === null ? 'Estadía' : `${nights} ${nights === 1 ? 'noche' : 'noches'}`}</Text></View>
      <View style={[s.grow, s.alignEnd]}><Text style={s.dateLabel}>SALIDA</Text><Text style={s.stayDate}>{stayDate(reservation.checkOut)}</Text></View>
    </View>
    {(total !== null || deposit !== null) && <View style={s.finances}>
      {total !== null && <View style={s.amountBlock}><Text style={s.muted}>Total de la estadía</Text><Text style={s.total}>{total}</Text></View>}
      {deposit !== null && <View style={s.amountBlock}><Text style={s.muted}>Reservó con </Text><Text style={s.deposit}>{deposit}</Text></View>}
      {/* <Text style={s.currencyNote}>Moneda no informada</Text> */}
    </View>}
    <View style={s.actions}>
      {(['check-in', 'check-out'] as const).map(action => {
        const enabled = !actionsDisabled && !registering && canRegisterReservation(reservation, action, today);
        const busy = registering?.id === reservation.id && registering?.action === action;
        const label = action === 'check-in' ? 'Registrar entrada' : 'Registrar salida';
        return <Pressable key={action} accessibilityRole="button" accessibilityLabel={`${label} de ${guest}`} accessibilityState={{ disabled: !enabled, busy }} disabled={!enabled} onPress={() => { void onRegister(reservation, action); }} style={({ pressed }) => [s.actionButton, action === 'check-out' && s.checkoutButton, !enabled && s.actionDisabled, pressed && { opacity: 0.7 }]}>
          {busy ? <ActivityIndicator size="small" color={action === 'check-in' ? colors.white : colors.primary} /> : <Ionicons name={action === 'check-in' ? 'log-in-outline' : 'log-out-outline'} size={18} color={action === 'check-in' ? colors.white : colors.primary} />}
          <Text style={[s.actionText, action === 'check-out' && { color: colors.primary }]}>{busy ? 'Registrando…' : label}</Text>
        </Pressable>;
      })}
    </View>
    <Text style={s.actionHint}>{state === 'CHECKED_IN'
      ? reservationDate(reservation.checkOut) === today ? 'Salida disponible para hoy.' : 'La salida se habilita el día del check-out.'
      : state === 'RESERVED' ? 'Entrada el día del check-in. Para registrar salida, primero registrá la entrada.'
      : 'Esta reserva no tiene acciones de entrada o salida disponibles.'}</Text>
  </View>;
}

const styles = (colors: ThemeColors) => StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 18 },
  actionButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 12, backgroundColor: colors.button, flexGrow: 1, flexBasis: 140 },
  checkoutButton: { backgroundColor: colors.light, borderWidth: 1, borderColor: colors.border },
  actionText: { color: colors.white, fontSize: 12, fontWeight: '700', flexShrink: 1 },
  actionDisabled: { opacity: 0.4 }, actionHint: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 9 },
  container: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 24, padding: 18 },
  overview: { flexDirection: 'row', alignItems: 'center', gap: 14 }, grow: { flex: 1, minWidth: 0 },
  dateTile: { backgroundColor: colors.light, borderRadius: 16, width: 62, minHeight: 74, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  dateNumber: { color: colors.primary, fontSize: 30, fontWeight: '800', letterSpacing: -1 }, dateMonth: { color: colors.primary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  eyebrow: { color: colors.muted, fontSize: 11, textTransform: 'capitalize', marginBottom: 5 }, roomTitle: { color: colors.ink, fontSize: 19, fontWeight: '700', letterSpacing: -0.4, marginBottom: 4 },
  muted: { color: colors.muted, fontSize: 11, lineHeight: 17 }, roomMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginTop: 18 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 }, pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 8 },
  dot: { width: 5, height: 5, borderRadius: 3 }, pillText: { fontSize: 10, fontWeight: '700' },
  section: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 20, marginTop: 20, marginBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sectionTitle: { color: colors.ink, fontSize: 14, fontWeight: '700' }, count: { backgroundColor: colors.light, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3 }, countText: { color: colors.primary, fontSize: 10, fontWeight: '700' },
  list: { gap: 14 }, reservation: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 15 },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 11 }, avatar: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.light, alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.primary, fontSize: 13, fontWeight: '800' }, guestName: { color: colors.ink, fontSize: 15, fontWeight: '700', lineHeight: 21, textTransform: 'capitalize' }, code: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 3 },
  badges: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 9, marginTop: 13 }, event: { color: colors.muted, fontSize: 11, fontWeight: '500' },
  stay: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18, paddingTop: 15, borderTopWidth: 1, borderColor: colors.border },
  dateLabel: { color: colors.muted, fontSize: 8, fontWeight: '700', letterSpacing: 1 }, stayDate: { color: colors.ink, fontSize: 15, fontWeight: '600', marginTop: 6 }, alignEnd: { alignItems: 'flex-end' },
  nights: { alignItems: 'center', gap: 5 }, nightsText: { color: colors.muted, fontSize: 9 },
  finances: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 17, paddingTop: 15, borderTopWidth: 1, borderColor: colors.border }, amountBlock: { flexGrow: 1, flexBasis: 100 },
  total: { color: colors.ink, fontSize: 19, fontWeight: '800', marginTop: 5, letterSpacing: -0.5 }, deposit: { color: colors.primary, fontSize: 16, fontWeight: '600', marginTop: 7 }, currencyNote: { color: colors.muted, fontSize: 9, width: '100%' },
  empty: { alignItems: 'center', paddingVertical: 22, paddingHorizontal: 12 }, emptyIcon: { width: 50, height: 50, borderRadius: 17, backgroundColor: colors.light, alignItems: 'center', justifyContent: 'center', marginBottom: 13 },
  emptyTitle: { color: colors.ink, fontSize: 14, fontWeight: '600', textAlign: 'center' }, emptyText: { color: colors.muted, fontSize: 12, lineHeight: 19, textAlign: 'center', marginTop: 7 },
});
