import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors as c } from '../constants/theme';

/**
 * Nền chung kiểu pastel: dải xanh xám rất nhạt, vài hình trang trí mờ (vòng nét đứt, chấm tròn)
 * ở góc, không bắt sự chú ý. Nội dung chính nằm trong thẻ trắng bo lớn.
 */
export default memo(function AppBackground({ children }) {
  return <View style={s.root}>
    <LinearGradient pointerEvents="none" colors={['#EEF3FA', '#E7EDF7', '#DFE7F3']} style={StyleSheet.absoluteFill} />
    <View pointerEvents="none" style={[s.ring, { top: 120, right: -90 }]} />
    <View pointerEvents="none" style={[s.ring, { bottom: 80, left: -120, width: 260, height: 260, borderRadius: 130 }]} />
    <View pointerEvents="none" style={[s.dot, { top: 70, right: 70 }]} />
    <View pointerEvents="none" style={[s.dot, { bottom: 220, right: 40, width: 10, height: 10, borderColor: '#8ED6E0' }]} />
    {children}
  </View>;
});
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background, overflow: 'hidden' },
  ring: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1.5, borderColor: '#C9D5EA', borderStyle: 'dashed' },
  dot: { position: 'absolute', width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#F4A3A3' },
});
