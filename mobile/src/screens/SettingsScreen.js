import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import SystemScreen from './SystemScreen';
import AlertSettingsScreen from './AlertSettingsScreen';
import { FilterChip, styles } from '../components/Common';
import { t } from '../i18n.js';
export default function SettingsScreen({ route, navigation }) {
  const [section, setSection] = useState(route.params?.section === 'alerts' ? 'alerts' : 'system');
  // Menu bên mở thẳng một mục qua tham số `section`; giữ tham số khớp với mục đang chọn để menu tô đúng dòng.
  useEffect(() => {
    const wanted = route.params?.section;
    if (wanted === 'alerts' || wanted === 'system') setSection(wanted);
  }, [route.params?.section]);
  const choose = value => { setSection(value); navigation.setParams({ section: value }); };
  // Nút quay lại và tiêu đề nằm ở thanh trên cùng dùng chung.
  return <View style={styles.page}>
    <View style={[styles.wrap, { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 }]}>
      <FilterChip title={t('Kết nối & ứng dụng')} selected={section === 'system'} onPress={() => choose('system')} />
      <FilterChip title={t('Cài đặt cảnh báo')} selected={section === 'alerts'} onPress={() => choose('alerts')} />
    </View>
    <View style={{ flex: 1, display: section === 'system' ? 'flex' : 'none' }}><SystemScreen /></View>
    <View style={{ flex: 1, display: section === 'alerts' ? 'flex' : 'none' }}><AlertSettingsScreen /></View>
  </View>;
}
