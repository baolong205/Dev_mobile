import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from './Icon';
import { Card, styles } from './Common';
import { colors as c, themed } from '../constants/theme';
import { connectionSummary } from '../utils/dashboardState';
import { t } from '../i18n.js';
export function ConnectionBadge({ state }) {
  const result = connectionSummary(state);
  return <View accessibilityLiveRegion="polite" style={s.connection}><Icon name={result.ready ? 'checkmark-circle' : 'cloud-offline-outline'} size={20} color={result.ready ? c.green : c.amber} /><Text style={[styles.value, { flex: 1 }]}>{result.label}</Text><Text style={s.caption}>{t('Trực tiếp')}</Text></View>;
}
export function MotionModeCards({ state }) {
  return <View style={s.grid}>
    <Card style={s.half}><Icon name="walk-outline" color={c.primary} size={28} /><Text style={styles.value}>{t('Chuyển động PIR')}</Text>
      <Text style={[s.status, { color: !state.reading || state.stale ? c.muted : state.reading.motion ? c.green : c.primary }]}>{!state.reading ? t('Chưa có dữ liệu') : state.reading.motion ? t('Có chuyển động') : t('Không có chuyển động')}</Text>{state.stale && state.reading ? <Text style={s.caption}>{t('Dữ liệu cũ')}</Text> : null}</Card>
    <Card style={s.half}><Icon name="bulb-outline" color={c.primary} size={28} /><Text style={styles.value}>{t('Chế độ LED')}</Text>
      <Text style={s.status}>{state.ledState ? state.ledState.mode === 'auto' ? 'AUTO' : 'MANUAL' : t('Chưa xác định')}</Text>
      <Text style={s.caption}>{state.ledState ? state.controlReady ? t('ESP32 đã xác nhận') : t('Trạng thái cần cập nhật') : t('Chờ phản hồi ESP32')}</Text></Card>
  </View>;
}
export function LEDStatusCard({ state }) {
  const actual = state.ledState && (!state.reading || Date.parse(state.ledState.receivedAt) >= Date.parse(state.reading.receivedAt)) ? state.ledState : state.reading;
  return <Card><View style={s.line}><Icon name="bulb-outline" size={23} color={c.primary} /><Text style={styles.heading}>{t('Trạng thái LED')}</Text></View>
    <View style={s.grid}>{['ledGreen', 'ledRed'].map((key, index) => {
      const value = actual?.[key], color = value === true ? index ? c.red : c.green : c.muted;
      return <View key={key} style={[s.led, { backgroundColor: value === true ? index ? c.redSoft : c.greenSoft : c.background }]}>
        <View style={[s.lamp, { backgroundColor: color }]} /><View style={{ flex: 1 }}><Text style={styles.value}>{index ? t('LED đỏ') : 'LED xanh'}</Text><Text style={[s.caption, { color }]}>{typeof value !== 'boolean' ? t('Chưa xác định') : value ? t('Bật') : t('Tắt')}</Text></View>
      </View>;
    })}</View>{!state.controlReady ? <Text style={s.caption}>{t('Trạng thái gần nhất; chưa sẵn sàng điều khiển. Xem bảng điều khiển bên dưới.')}</Text> : null}</Card>;
}
export function SystemSummaryCard({ state }) {
  const connected = connectionSummary(state);
  const rows = [
    ['storefront-outline', t('Trạng thái cửa hàng'), connected.ready ? t('Có dữ liệu mới') : t('Chưa xác định')],
    ['wifi-outline', t('Kết nối thiết bị'), connected.ready ? t('Đang kết nối') : connected.label],
    ['settings-outline', t('Chế độ vận hành'), !state.ledState ? t('Chưa xác định') : `${state.ledState.mode === 'auto' ? t('Tự động (AUTO)') : t('Thủ công (MANUAL)')}${state.controlReady ? '' : t(' · Cũ')}`],
  ];
  return <Card><Text style={styles.heading}>{t('Tóm tắt nhanh hệ thống')}</Text>{rows.map(([icon, label, value]) => <View key={label} style={s.summaryRow}>
    <Icon name={icon} size={20} color={c.primary} /><Text style={[styles.body, { flex: 1 }]}>{label}</Text><Text style={[styles.value, { flex: 1, textAlign: 'right', fontSize: 12 }]}>{value}</Text>
  </View>)}</Card>;
}
const s = themed(() => ({
  grid: { flexDirection: 'row', gap: 12 }, half: { flex: 1, minWidth: 0, padding: 16, gap: 10 },
  connection: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, paddingVertical: 2 },
  caption: { fontSize: 11, color: c.muted, lineHeight: 17 }, status: { color: c.deepBlue, fontSize: 15, fontWeight: '800', lineHeight: 21 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  led: { flex: 1, minWidth: 0, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  lamp: { width: 12, height: 12, borderRadius: 6 }, summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border },
}));