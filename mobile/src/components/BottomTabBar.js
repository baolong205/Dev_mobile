import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors as c, fonts as f } from '../constants/theme';

// Chỉ các màn có biểu tượng ở đây mới hiện trên thanh tab; Cài đặt và Chi tiết cảm biến là màn ẩn.
const icons = { Dashboard: 'home', Store: 'cube', Stats: 'stats-chart', Alerts: 'notifications' };
const FULL_SCREEN = ['SensorDetail'];
/** Thanh tab trắng tối giản: tab đang mở dùng biểu tượng đặc màu đen. */
export default function BottomTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  // Màn chi tiết cảm biến dùng toàn màn hình với nút riêng ở đáy, nên ẩn thanh tab.
  if (FULL_SCREEN.includes(state.routes[state.index]?.name)) return null;
  return <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>{state.routes.map((route, index) => {
    if (!icons[route.name]) return null;
    const focused = state.index === index, label = descriptors[route.key].options.title;
    return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}
      onPress={() => { const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true }); if (!focused && !event.defaultPrevented) navigation.navigate(route.name); }}
      onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
      style={({ pressed }) => [s.tab, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={[s.iconWrap, focused && { backgroundColor: c.coralSoft }]}><Ionicons name={focused ? icons[route.name] : `${icons[route.name]}-outline`} size={20} color={focused ? c.coral : c.muted} /></View>
      <Text numberOfLines={1} style={[s.label, { color: focused ? c.text : c.muted, fontFamily: focused ? f.semibold : f.regular }]}>{label}</Text>
    </Pressable>;
  })}</View>;
}
const s = StyleSheet.create({
  bar: { flexDirection: 'row', paddingHorizontal: 6, paddingTop: 8, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    shadowColor: '#5A6E96', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 8 },
  iconWrap: { width: 40, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, minWidth: 0, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 11 },
});
