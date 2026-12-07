import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HomeTabs from '../components/HomeTabs';
import ChartsScreen from './ChartsScreen';
import HistoryScreen from './HistoryScreen';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t, tr } from '../i18n.js';

const VIEWS = tr([{ key: 'charts', label: 'Biểu đồ' }, { key: 'history', label: 'Lịch sử' }]);

/** Thống kê = Biểu đồ + Lịch sử trong một tab; cả hai giữ trạng thái khi chuyển qua lại. */
export default function StatsScreen({ route, navigation }) {
  const [view, setView] = useState('charts');
  useEffect(() => {
    const wanted = route.params?.view;
    if (wanted && VIEWS.some(item => item.key === wanted)) { setView(wanted); navigation.setParams({ view: undefined }); }
  }, [route.params?.view, navigation]);
  return <View style={{ flex: 1 }}>
    <View style={s.head}>
      <Text accessibilityRole="header" style={s.title}>{t('Thống kê')}</Text>
      <HomeTabs items={VIEWS} value={view} onChange={setView} />
    </View>
    <View style={{ flex: 1, display: view === 'charts' ? 'flex' : 'none' }}><ChartsScreen embedded /></View>
    <View style={{ flex: 1, display: view === 'history' ? 'flex' : 'none' }}><HistoryScreen embedded /></View>
  </View>;
}
const s = themed(() => ({
  head: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  title: { fontSize: 32, lineHeight: 40, fontFamily: f.bold, color: c.text, letterSpacing: -1 },
}));
