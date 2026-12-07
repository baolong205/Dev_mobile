import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors as c, themed } from '../constants/theme';
import { usePreferences } from '../hooks/PreferencesContext';

/**
 * Nền chung kiểu pastel: dải xanh xám rất nhạt, vài hình trang trí mờ (vòng nét đứt, chấm tròn)
 * ở góc, không bắt sự chú ý. Nội dung chính nằm trong thẻ trắng bo lớn.
 */
export default memo(function AppBackground({ children }) {
  usePreferences(); // dựng lại khi đổi bộ màu
  return <View style={s.root}>
    <LinearGradient pointerEvents="none" colors={c.bgGradient} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={[s.ring, { top: 120, right: -90 }]} />
    <View pointerEvents="none" style={[s.ring, { bottom: 80, left: -120, width: 260, height: 260, borderRadius: 130 }]} />
    <View pointerEvents="none" style={[s.dot, { top: 70, right: 70 }]} />
    <View pointerEvents="none" style={[s.dot, { bottom: 220, right: 40, width: 10, height: 10, borderColor: c.dotB }]} />
    {children}
  </View>;
});
const s = themed(() => ({
  root: { flex: 1, backgroundColor: c.background, overflow: 'hidden' },
  ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1.5, borderColor: c.ring, borderStyle: 'dashed' },
  dot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.dotA },
}));
