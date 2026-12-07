import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import Logo from './Logo';
import { useAuth } from '../hooks/AuthContext';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

// Mỗi mục: [nhãn, màn, tham số]. Nhóm đặt theo cách người dùng nghĩ: theo dõi gì, xem cửa hàng, tài khoản.
const GROUPS = [
  { title: 'GIÁM SÁT', items: [
    ['Nhiệt độ', 'SensorDetail', { kind: 'temperature' }],
    ['Độ ẩm', 'SensorDetail', { kind: 'humidity' }],
    ['Chuyển động', 'SensorDetail', { kind: 'motion' }],
    ['Đèn báo', 'SensorDetail', { kind: 'light' }],
  ] },
  { title: 'CỬA HÀNG', items: [
    ['Cửa hàng 3D', 'Store'],
    ['Biểu đồ', 'Stats', { view: 'charts' }],
    ['Lịch sử', 'Stats', { view: 'history' }],
    ['Cảnh báo', 'Alerts'],
  ] },
  { title: 'KHO', items: [
    ['Sản phẩm', 'Inventory', { view: 'products', filter: 'all' }],
    ['Nhập/Xuất', 'Inventory', { view: 'movements' }],
    ['Sắp hết hàng', 'Inventory', { view: 'products', filter: 'low' }],
    ['Hạn sử dụng', 'Inventory', { view: 'products', filter: 'expiring' }],
    ['Bảo quản', 'Inventory', { view: 'products', filter: 'risk' }],
  ] },
  { title: 'TÀI KHOẢN', items: [
    ['Cài đặt', 'Settings', { section: 'system' }],
    ['Cài đặt cảnh báo', 'Settings', { section: 'alerts' }],
  ] },
];

/** Menu trượt từ trái, chia nhóm; mục đang mở được tô sáng. */
export default function SideMenu({ open, onClose, onNavigate, current }) {
  const insets = useSafeAreaInsets();
  const { user, isAdmin, logout } = useAuth();
  const state = useSmartStore();
  const width = Math.min(340, Dimensions.get('window').width * 0.84);
  const x = useRef(new Animated.Value(-width)).current;
  const [visible, setVisible] = useState(open);

  useEffect(() => {
    if (open) setVisible(true);
    Animated.timing(x, { toValue: open ? 0 : -width, duration: 220, useNativeDriver: true })
      .start(({ finished }) => { if (finished && !open) setVisible(false); });
  }, [open, width, x]);

  const online = state.connection === 'connected' && !state.stale && !!state.reading;
  const go = (screen, params) => { onClose(); onNavigate(screen, params); };
  const isCurrent = (screen, params) => current?.name === screen
    && (!params || Object.entries(params).every(([k, v]) => k === 'section' ? (current.params?.section || 'system') === v : current.params?.[k] === v));

  return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
    <Pressable style={s.scrim} onPress={onClose} accessibilityLabel={t('Đóng menu')} />
    <Animated.View style={[s.panel, { width, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 12, transform: [{ translateX: x }] }]}>
      <View style={s.brand}>
        <Logo size={46} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.brandTitle} numberOfLines={1}>Smart<Text style={{ color: c.gold }}>Store</Text></Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={[s.statusDot, { backgroundColor: online ? c.green : c.red }]} />
            <Text style={s.brandSub} numberOfLines={1}>ESP32 · {online ? t('Trực tuyến') : t('Mất kết nối')}</Text>
          </View>
        </View>
      </View>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => go('Dashboard')} style={({ pressed }) => [s.overview, { opacity: pressed ? 0.75 : 1 }]}>
          <View style={[s.bullet, { backgroundColor: c.gold, width: 9, height: 9 }]} />
          <Text style={[s.overviewText, current?.name === 'Dashboard' && { color: c.gold }]}>{t('Tổng quan')}</Text>
        </Pressable>
        {GROUPS.map(group => <View key={group.title} style={s.group}>
          <View style={s.groupHead}><View style={s.groupBar} /><Text style={s.groupTitle}>{t(group.title)}</Text></View>
          {group.items.map(([label, screen, params]) => {
            const active = isCurrent(screen, params);
            return <Pressable key={label} onPress={() => go(screen, params)} accessibilityRole="button" accessibilityState={{ selected: active }}
              style={({ pressed }) => [s.item, active && s.itemActive, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={[s.bullet, active && { backgroundColor: c.gold }]} />
              <Text style={[s.itemText, active && { color: c.drawerText, fontFamily: f.semibold }]}>{t(label)}</Text>
            </Pressable>;
          })}
        </View>)}
      </ScrollView>
      <View style={s.footer}>
        <View style={s.avatar}><Text style={s.avatarText}>{user?.username?.[0]?.toUpperCase() || 'S'}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.name} numberOfLines={1}>{user?.username || '--'}</Text>
          <Text style={s.role}>{isAdmin ? t('Quản trị viên') : t('Người xem')}</Text>
        </View>
        <Pressable onPress={() => { onClose(); void logout(); }} accessibilityRole="button" style={({ pressed }) => [s.logout, { opacity: pressed ? 0.7 : 1 }]}>
          <Text style={s.logoutText}>{t('Đăng xuất')}</Text>
        </Pressable>
      </View>
    </Animated.View>
  </Modal>;
}

const s = themed(() => ({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000066' },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: c.drawer, borderTopRightRadius: 26, borderBottomRightRadius: 26,
    paddingHorizontal: 14, gap: 14, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 24, shadowOffset: { width: 6, height: 0 }, elevation: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 },
  brandTitle: { fontSize: 24, fontFamily: f.bold, color: c.drawerText, fontStyle: 'italic', letterSpacing: -0.5 },
  brandSub: { fontSize: 13, fontFamily: f.regular, color: c.drawerMuted, flexShrink: 1 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  overview: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.drawerCard, borderRadius: 16, paddingHorizontal: 18, paddingVertical: 16 },
  overviewText: { fontSize: 18, fontFamily: f.semibold, color: c.drawerText },
  group: { backgroundColor: c.drawerCard + '99', borderRadius: 16, overflow: 'hidden', paddingBottom: 6 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.drawerCard, paddingHorizontal: 18, paddingVertical: 12, marginBottom: 4 },
  groupBar: { width: 3, height: 16, borderRadius: 2, backgroundColor: c.gold },
  groupTitle: { fontSize: 13, fontFamily: f.bold, color: c.gold, letterSpacing: 1.6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 11, marginHorizontal: 6, borderRadius: 12 },
  itemActive: { backgroundColor: c.drawerCard },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: c.drawerMuted + '66' },
  itemText: { fontSize: 16, fontFamily: f.regular, color: c.drawerMuted },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.drawerCard, borderRadius: 18, padding: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23, backgroundColor: c.gold, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontFamily: f.bold, color: c.drawer },
  name: { fontSize: 16, fontFamily: f.semibold, color: c.drawerText },
  role: { fontSize: 13, fontFamily: f.regular, color: c.drawerMuted },
  logout: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: c.drawer },
  logoutText: { fontSize: 14, fontFamily: f.semibold, color: c.drawerText },
}));
