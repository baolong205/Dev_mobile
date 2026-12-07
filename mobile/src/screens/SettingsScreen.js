import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors as c, fonts as f } from '../constants/theme';
import SystemScreen from './SystemScreen';
import AlertSettingsScreen from './AlertSettingsScreen';
import { FilterChip, styles } from '../components/Common';
export default function SettingsScreen({ route, navigation }) {
  const [section, setSection] = useState('system');
  useEffect(() => {
    if (route.params?.section === 'alerts') { setSection('alerts'); navigation.setParams({ section: undefined }); }
  }, [route.params?.section, navigation]);
  const back = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Dashboard'));
  return <View style={styles.page}>
    {/* Cài đặt mở từ ô avatar ở Trang chủ (không còn là tab), nên có nút quay lại. */}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" onPress={back} hitSlop={8}
        style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 14, backgroundColor: c.card, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Ionicons name="chevron-back" size={20} color={c.text} />
      </Pressable>
      <Text accessibilityRole="header" style={{ fontSize: 28, fontFamily: f.bold, color: c.text, letterSpacing: -0.8 }}>Cài đặt</Text>
    </View>
    <View style={[styles.wrap, { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }]}>
      <FilterChip title="Kết nối & ứng dụng" selected={section === 'system'} onPress={() => setSection('system')} />
      <FilterChip title="Cài đặt cảnh báo" selected={section === 'alerts'} onPress={() => setSection('alerts')} />
    </View>
    <View style={{ flex: 1, display: section === 'system' ? 'flex' : 'none' }}><SystemScreen /></View>
    <View style={{ flex: 1, display: section === 'alerts' ? 'flex' : 'none' }}><AlertSettingsScreen /></View>
  </View>;
}