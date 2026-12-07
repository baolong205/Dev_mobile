import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from './Icon';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

/**
 * Thẻ cảm biến màu pastel trong băng vuốt ngang ở Trang chủ (như thẻ "Welsh Corgi"):
 * nguồn + tên ở trên, con số lớn ở giữa, biểu tượng mờ làm "ảnh", nút vuông trắng góc phải dưới.
 */
export default memo(function SensorTile({ card, onPress, width = 172 }) {
  const [soft, strong] = card.palette;
  return <Pressable accessibilityRole="button" accessibilityLabel={t('{0}: {1} {2}. Mở chi tiết', card.title, card.value, card.unit)}
    onPress={onPress} style={({ pressed }) => [s.wrap, { width, transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
    <LinearGradient colors={[soft, strong]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.card}>
      <Icon name={card.icon} size={118} color="#FFFFFF" style={s.art} />
      <Text style={s.source} numberOfLines={1}>{card.source}</Text>
      <Text style={s.title} numberOfLines={1}>{card.title}</Text>
      <View style={{ flex: 1 }} />
      <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {card.value}{card.unit ? <Text style={s.unit}> {card.unit}</Text> : null}
      </Text>
      <View style={s.foot}>
        <View style={s.status}><Text style={s.statusText} numberOfLines={1}>{card.status}</Text></View>
        <View style={s.go}><Icon name="arrow-forward" size={16} color={strong} /></View>
      </View>
    </LinearGradient>
  </Pressable>;
});

const s = themed(() => ({
  wrap: { borderRadius: 26, shadowColor: c.shadow, shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  card: { height: 224, borderRadius: 26, padding: 16, overflow: 'hidden' },
  art: { position: 'absolute', right: -22, top: 58, opacity: 0.28 },
  source: { fontSize: 11, fontFamily: f.medium, color: '#FFFFFFE6' },
  title: { fontSize: 21, lineHeight: 27, fontFamily: f.semibold, color: '#FFFFFF', letterSpacing: -0.4 },
  value: { fontSize: 34, lineHeight: 40, fontFamily: f.bold, color: '#FFFFFF', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontFamily: f.medium, color: '#FFFFFFD9', letterSpacing: 0 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 8 },
  status: { flexShrink: 1, backgroundColor: '#FFFFFF40', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: f.medium, color: '#FFFFFF' },
  go: { width: 34, height: 34, borderRadius: 11, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center' },
}));
