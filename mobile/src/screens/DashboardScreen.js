import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { useAuth } from '../hooks/AuthContext';
import { Lamp, Message, styles } from '../components/Common';
import HomeTabs from '../components/HomeTabs';
import SensorTile from '../components/SensorTile';
import RecentStrip from '../components/RecentStrip';
import SystemHealth from '../components/SystemHealth';
import DaySummary from '../components/DaySummary';
import EnvironmentAlerts from '../components/EnvironmentAlerts';
import LedControls from '../components/LedControls';
import StoreWatch from '../components/StoreWatch';
import { HOME_FILTERS, recentItems, sensorCards } from '../utils/homeData';
import { verdict } from '../utils/dashboardState';
import { colors as c, fonts as f } from '../constants/theme';

function Section({ title, action, onAction, children }) {
  return <View style={{ gap: 12 }}>
    <View style={s.sectionHead}>
      <Text style={s.sectionTitle}>{title}</Text>
      {action ? <Pressable hitSlop={8} onPress={onAction}><Text style={s.sectionAction}>{action}</Text></Pressable> : null}
    </View>
    {children}
  </View>;
}

/** Trang chủ kiểu "Pets": tiêu đề đậm, tab chữ lọc, băng thẻ pastel vuốt ngang, mục "Gần đây". */
export default function DashboardScreen({ navigation }) {
  const state = useSmartStore();
  const { user } = useAuth();
  const { alerts } = state;
  const [filter, setFilter] = useState('all');
  const cards = sensorCards(filter, state);
  const recent = useMemo(() => recentItems(state.events, alerts.active), [state.events, alerts.active]);
  const v = verdict(state);
  const initial = user?.username?.[0]?.toUpperCase() || 'S';

  return <ScrollView style={styles.page} contentContainerStyle={[styles.content, { gap: 22, paddingTop: 12 }]}
    refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={c.text} colors={[c.coral]} />}>
    {/* Đầu trang: lời chào + tiêu đề đậm; bên phải chuông cảnh báo và ô avatar (mở Cài đặt). */}
    <View style={s.header}>
      <View style={{ flex: 1 }}>
        <Text style={s.hello}>Xin chào, {user?.username || 'bạn'}</Text>
        <Text accessibilityRole="header" style={s.title}>SmartStore</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={alerts.active.length ? `Mở ${alerts.active.length} cảnh báo` : 'Mở cảnh báo'}
        onPress={() => navigation.navigate('Alerts')} style={({ pressed }) => [s.square, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name="notifications-outline" size={20} color={c.text} />
        {alerts.active.length ? <View style={s.dot} /> : null}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Mở cài đặt tài khoản" onPress={() => navigation.navigate('Settings')}
        style={({ pressed }) => [s.square, s.avatar, { opacity: pressed ? 0.7 : 1 }]}>
        <Text style={s.avatarText}>{initial}</Text>
      </Pressable>
    </View>

    {/* Một dòng trả lời "Cửa hàng có ổn không?"; chạm để xem cảnh báo khi có vấn đề. */}
    <Pressable onPress={v.tone === 'green' ? undefined : () => navigation.navigate('Alerts')} style={s.verdict} accessibilityRole="summary">
      <Lamp tone={v.tone} size={8} />
      <View style={{ flex: 1 }}><Text style={s.verdictTitle} numberOfLines={1}>{v.title}</Text>
        <Text style={s.verdictDetail} numberOfLines={1}>{v.detail}</Text></View>
      {v.tone !== 'green' ? <Ionicons name="chevron-forward" size={16} color={c.muted} /> : null}
    </Pressable>
    {state.error || state.socketError ? <Message title="Không kết nối được máy chủ" detail={state.error || state.socketError} error onRetry={state.refresh} /> : null}

    <HomeTabs items={HOME_FILTERS} value={filter} onChange={setFilter} />

    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.carousel}>
      {cards.map(card => <SensorTile key={card.kind} card={card} width={cards.length === 1 ? 260 : 172}
        onPress={() => navigation.navigate('SensorDetail', { kind: card.kind })} />)}
    </ScrollView>

    {alerts.active.length && (filter === 'all' || filter === 'env') ? <EnvironmentAlerts state={state} navigation={navigation} /> : null}

    <Section title="Gần đây" action={alerts.active.length ? 'Cảnh báo' : undefined} onAction={() => navigation.navigate('Alerts')}>
      <RecentStrip items={recent} />
    </Section>

    {filter === 'all' ? <><SystemHealth state={state} /><DaySummary revision={alerts.revision} onOpenCharts={() => navigation.navigate('Stats')} /></> : null}
    {filter === 'env' ? <DaySummary revision={alerts.revision} onOpenCharts={() => navigation.navigate('Stats')} /> : null}
    {filter === 'light' ? <LedControls state={state} /> : null}
    {filter === 'security' ? <StoreWatch /> : null}
  </ScrollView>;
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hello: { fontSize: 14, fontFamily: f.medium, color: c.muted },
  title: { fontSize: 32, lineHeight: 40, fontFamily: f.bold, color: c.text, letterSpacing: -1 },
  square: { width: 46, height: 46, borderRadius: 15, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#5A6E96', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  avatar: { backgroundColor: c.sky },
  avatarText: { fontSize: 16, fontFamily: f.bold, color: c.text },
  dot: { position: 'absolute', top: 11, right: 12, width: 8, height: 8, borderRadius: 4, backgroundColor: c.coral, borderWidth: 1.5, borderColor: c.card },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12 },
  verdictTitle: { fontSize: 14, fontFamily: f.semibold, color: c.text },
  verdictDetail: { fontSize: 12, fontFamily: f.regular, color: c.muted },
  bleed: { marginHorizontal: -16 },
  carousel: { gap: 14, paddingHorizontal: 16, paddingBottom: 10 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 19, fontFamily: f.bold, color: c.text, letterSpacing: -0.3 },
  sectionAction: { fontSize: 13, fontFamily: f.semibold, color: c.coral },
});
