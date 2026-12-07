import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { styles } from '../components/Common';
import Store3D from '../components/Store3D';
import LedControls from '../components/LedControls';
import SystemHealth from '../components/SystemHealth';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { t } from '../i18n.js';

/** Tab Cửa hàng 3D: mô hình tương tác, điều khiển đèn và sức khỏe hệ thống. */
export default function StoreScreen() {
  const state = useSmartStore();
  return <ScrollView style={styles.page} contentContainerStyle={[styles.content, { gap: 18, paddingTop: 12 }]}
    refreshControl={<RefreshControl refreshing={state.refreshing} onRefresh={state.refresh} tintColor={c.text} colors={[c.coral]} />}>
    <View>
      <Text style={s.pre}>{t('Mô hình tương tác')}</Text>
      <Text accessibilityRole="header" style={s.title}>{t('Cửa hàng 3D')}</Text>
    </View>
    <Store3D state={state} />
    <LedControls state={state} />
    <SystemHealth state={state} />
  </ScrollView>;
}
const s = themed(() => ({
  pre: { fontSize: 14, fontFamily: f.medium, color: c.muted },
  title: { fontSize: 32, lineHeight: 40, fontFamily: f.bold, color: c.text, letterSpacing: -1 },
}));
