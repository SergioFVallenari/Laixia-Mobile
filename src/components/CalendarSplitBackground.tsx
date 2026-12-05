import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ThemeColors } from '../theme';

export function CalendarSplitBackground({ turnover, colors }: { turnover: boolean; colors: ThemeColors }) {
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const diagonal = Math.hypot(width, height);
  const angle = -Math.atan2(height, width) * 180 / Math.PI;

  return (
    <View pointerEvents="none" onLayout={({ nativeEvent: { layout } }) => {
      setSize(previous => previous.width === layout.width && previous.height === layout.height
        ? previous : { width: layout.width, height: layout.height });
    }} style={[s.background, { backgroundColor: colors.surface }]}>
      <View style={[s.triangle, {
        borderTopWidth: height, borderRightWidth: width, borderTopColor: colors.errorLight,
      }]} />
      <View style={[s.triangle, {
        borderBottomWidth: height, borderLeftWidth: width,
        borderBottomColor: turnover ? colors.errorLight : colors.successLight,
      }]} />
      {turnover && <View style={[s.line, {
        top: height / 2 - 1, left: (width - diagonal) / 2, width: diagonal,
        backgroundColor: colors.error, transform: [{ rotate: `${angle}deg` }],
      }]} />}
    </View>
  );
}

const s = StyleSheet.create({
  background: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 10, overflow: 'hidden' },
  triangle: { position: 'absolute', top: 0, left: 0, width: 0, height: 0, borderStyle: 'solid', borderColor: 'transparent' },
  line: { position: 'absolute', height: 2 },
});
