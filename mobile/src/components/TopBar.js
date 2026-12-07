import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Icon from './Icon';
import Logo from './Logo';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { recentItems } from '../utils/homeData';
import { inventoryNotices } from '../utils/inventoryData';
import { colors as c, fonts as f, shadow, themed } from '../constants/theme';
import { t } from '../i18n.js';

const TITLES = { Dashboard: 'Trang chủ', Store: 'Cửa hàng 3D', Stats: 'Thống kê', Alerts: 'Cảnh báo', Settings: 'Cài đặt', SensorDetail: 'Chi tiết',
  Inventory: 'Kho hàng', Product: 'Sản phẩm', ProductForm: 'Sản phẩm' };
const DOT = { motion: 'coral', light: 'accent', info: 'green', alert: 'amber', inventory: 'amber' };

/** "5 phút", "2 giờ"… tính từ bây giờ. */
export function ago(at, now = Date.now()) {
  const minutes = Math.max(0, Math.round((now - Date.parse(at)) / 60000));
  if (minutes < 1) return t('Vừa xong');
  if (minutes < 60) return t('{0} phút', minutes);
  const hours = Math.round(minutes / 60);
  return hours < 24 ? t('{0} giờ', hours) : t('{0} ngày', Math.round(hours / 24));
}

/**
 * Thanh trên cùng dùng chung: quay lại, mở menu bên, logo + tên màn, chuông thông báo (danh sách thả xuống)
 * và nút Cài đặt.
 */
export default function TopBar({ routeName, canGoBack, onBack, onMenu, onNavigate }) {
  const state = useSmartStore();
  const [open, setOpen] = useState(false);
  // Việc kho cần làm (bảo quản, sắp hết, hạn dùng) đứng đầu, sau đó là cảnh báo và hoạt động gần đây.
  const items = useMemo(() => [...inventoryNotices(state.inventory?.summary), ...recentItems(state.events, state.alerts.active, 6)].slice(0, 8),
    [state.inventory?.summary, state.events, state.alerts.active]);
  const unread = state.alerts.active.length > 0 || items.some(item => item.kind === 'inventory');
  const go = (screen, params) => { setOpen(false); onNavigate(screen, params); };

  return <View style={s.bar}>
    {canGoBack ? <Square label={t('Quay lại')} onPress={onBack}><Icon name="chevron-back" size={20} color={c.text} /></Square> : null}
    <Square label={t('Mở menu')} onPress={onMenu} filled><Icon name="menu" size={20} color={c.onCoral} /></Square>
    <Logo size={34} style={{ marginLeft: 2 }} />
    <Text numberOfLines={1} accessibilityRole="header" style={s.title}>{t(TITLES[routeName] || 'SmartStore')}</Text>
    {unread ? <View style={s.liveDot} /> : null}
    <Square label={unread ? t('Mở {0} cảnh báo', state.alerts.active.length) : t('Thông báo')} onPress={() => setOpen(true)}>
      <Icon name="notifications" size={20} color={c.text} />
    </Square>
    <Square label={t('Cài đặt')} onPress={() => onNavigate('Settings')} active={routeName === 'Settings'}>
      <Icon name="settings-outline" size={20} color={routeName === 'Settings' ? c.onCoral : c.text} />
    </Square>

    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <Pressable style={s.scrim} onPress={() => setOpen(false)} accessibilityLabel={t('Đóng menu')}>
        <Pressable style={s.panel} onPress={() => {}}>
          <Text style={s.panelTitle}>{t('Thông báo')}</Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {items.length ? items.map(item => <Pressable key={item.id} onPress={() => (item.kind === 'inventory' ? go('Inventory', { filter: item.filter, view: 'products' }) : go(item.kind === 'alert' ? 'Alerts' : 'Dashboard'))}
              style={({ pressed }) => [s.row, { opacity: pressed ? 0.7 : 1 }]}>
              <View style={[s.dot, { backgroundColor: item.tone === 'red' ? c.red : c[DOT[item.kind]] || c.green }]} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={s.rowTitle}>{item.kind === 'inventory' ? item.heading : item.kind === 'alert' ? t('Cảnh báo') : item.kind === 'motion' ? t('Chuyển động') : item.kind === 'light' ? t('Đèn báo') : t('Hoạt động')}</Text>
                <Text numberOfLines={2} style={s.rowBody}>{item.title}</Text>
              </View>
              {item.at ? <Text style={s.rowTime}>{ago(item.at)}</Text> : null}
            </Pressable>) : <Text style={[s.rowBody, { padding: 18 }]}>{t('Chưa có thông báo nào.')}</Text>}
          </ScrollView>
          <Pressable onPress={() => go('Alerts')} style={({ pressed }) => [s.footer, { opacity: pressed ? 0.7 : 1 }]} accessibilityRole="button">
            <Text style={s.footerText}>{t('Xem tất cả thông báo')} ›</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  </View>;
}

function Square({ children, label, onPress, filled = false, active = false }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
    style={({ pressed }) => [s.square, (filled || active) && { backgroundColor: c.coral, borderColor: c.coral }, { opacity: pressed ? 0.7 : 1 }]}>
    {children}
  </Pressable>;
}

const s = themed(() => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10,
    backgroundColor: c.card, borderBottomWidth: 1, borderBottomColor: c.hairline },
  square: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: c.sunken, borderWidth: 1, borderColor: c.border },
  title: { flex: 1, minWidth: 0, fontSize: 19, fontFamily: f.semibold, color: c.text, letterSpacing: -0.3 },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: c.red },
  scrim: { flex: 1, backgroundColor: '#0000002E', alignItems: 'flex-end', paddingTop: 96, paddingHorizontal: 14 },
  panel: { width: '100%', maxWidth: 420, backgroundColor: c.card, borderRadius: 22, overflow: 'hidden', ...shadow, elevation: 12 },
  panelTitle: { fontSize: 18, fontFamily: f.semibold, color: c.text, paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.hairline },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 18, paddingVertical: 12,
    backgroundColor: c.surface2, borderBottomWidth: 1, borderBottomColor: c.hairline },
  dot: { width: 9, height: 9, borderRadius: 5, marginTop: 6 },
  rowTitle: { fontSize: 15, fontFamily: f.semibold, color: c.text },
  rowBody: { fontSize: 13, lineHeight: 19, fontFamily: f.regular, color: c.muted },
  rowTime: { fontSize: 12, fontFamily: f.regular, color: c.muted, marginTop: 2 },
  footer: { paddingVertical: 14, alignItems: 'center' },
  footerText: { fontSize: 15, fontFamily: f.semibold, color: c.coral },
}));
