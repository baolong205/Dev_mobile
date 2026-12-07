import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from './Icon';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { styles } from './Common';
import { t } from '../i18n.js';

const LOOK = {
  motion: { icon: 'walk', bg: '#F9C8D3', ink: '#D9587A' },
  light: { icon: 'bulb', bg: '#D9D5FA', ink: '#6A5DD6' },
  info: { icon: 'pulse', bg: '#DCE6F5', ink: '#4F6A93' },
  alert: { icon: 'warning', bg: '#FFD3BD', ink: '#D9692F' },
};
const time = value => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Mục "Gần đây" (như hàng "Popular"): ô vuông màu pastel vuốt ngang, mỗi ô một sự kiện. */
export default function RecentStrip({ items }) {
  if (!items.length) {
    return <View style={s.empty}><Icon name="sparkles-outline" size={18} color={c.muted} />
      <Text style={[styles.body, { flex: 1, fontSize: 13 }]}>{t('Chưa có hoạt động trong phiên này. Khi có người đi qua hoặc bạn bật/tắt đèn, sự kiện sẽ hiện ở đây.')}</Text></View>;
  }
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 8 }}>
    {items.map(item => {
      const look = item.kind === 'alert' && item.tone === 'red' ? { ...LOOK.alert, bg: '#FBC4C4', ink: c.red } : LOOK[item.kind] || LOOK.info;
      return <View key={item.id} style={s.item} accessibilityLabel={t('{0}, lúc {1}', item.title, time(item.at))}>
        <View style={[s.tile, { backgroundColor: look.bg }]}>
          <Icon name={look.icon} size={34} color={look.ink} />
          <View style={s.time}><Text style={s.timeText}>{time(item.at)}</Text></View>
        </View>
        <Text style={s.caption} numberOfLines={2}>{item.title}</Text>
      </View>;
    })}
  </ScrollView>;
}

const s = themed(() => ({
  item: { width: 104, gap: 6 },
  tile: { width: 104, height: 104, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  time: { position: 'absolute', right: 7, bottom: 7, backgroundColor: c.glass, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  timeText: { fontSize: 10, fontFamily: f.semibold, color: c.text, fontVariant: ['tabular-nums'] },
  caption: { fontSize: 12, lineHeight: 16, fontFamily: f.medium, color: c.text },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.card, borderRadius: 20, padding: 14 },
}));
