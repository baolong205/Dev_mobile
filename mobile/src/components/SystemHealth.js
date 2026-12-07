import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Icon from './Icon';
import { Card, Lamp, styles } from './Common';
import { colors as c, fonts as f, themed } from '../constants/theme';
import { systemHealth } from '../utils/dashboardState';
import { t } from '../i18n.js';

const TINT = { get green() { return c.greenSoft; }, get amber() { return c.amberSoft; }, get red() { return c.redSoft; }, get gray() { return c.background; } };
const INK = { get green() { return c.green; }, get amber() { return c.amber; }, get red() { return c.red; }, get gray() { return c.muted; } };

/** Đường đi của dữ liệu ESP32 → MQTT → Backend → MongoDB, mỗi chặng có đèn trạng thái thật. */
export default memo(function SystemHealth({ state }) {
  const { nodes, okCount, allOk } = systemHealth(state);
  return <Card style={{ gap: 14 }}>
    <View style={s.head}>
      <Text style={styles.heading}>{t('Sức khỏe hệ thống')}</Text>
      <View style={[s.pill, { backgroundColor: allOk ? c.greenSoft : c.amberSoft }]}>
        <Text style={[s.pillText, { color: allOk ? c.green : c.amber }]}>{okCount}/{nodes.length} {t('hoạt động')}</Text>
      </View>
    </View>
    <View style={s.row} accessibilityRole="summary"
      accessibilityLabel={nodes.map(node => `${node.label}: ${node.status}`).join(', ')}>
      {nodes.map((node, index) => <React.Fragment key={node.key}>
        {index ? <View style={[s.link, { backgroundColor: node.tone === 'green' && nodes[index - 1].tone === 'green' ? c.green : c.border }]} /> : null}
        <View style={s.node}>
          <View style={[s.icon, { backgroundColor: TINT[node.tone] }]}>
            <Icon name={node.icon} size={20} color={INK[node.tone]} />
            <View style={s.lamp}><Lamp tone={node.tone} size={7} /></View>
          </View>
          <Text style={s.label} numberOfLines={1}>{node.label}</Text>
          <Text style={[s.status, { color: INK[node.tone] }]} numberOfLines={2}>{node.status}</Text>
        </View>
      </React.Fragment>)}
    </View>
  </Card>;
});

const s = themed(() => ({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 12, fontFamily: f.semibold },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  node: { flex: 1, minWidth: 0, alignItems: 'center', gap: 4 },
  icon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  lamp: { position: 'absolute', top: -4, right: -6, backgroundColor: c.card, borderRadius: 10 },
  link: { width: 14, height: 2, borderRadius: 1, marginTop: 22, marginHorizontal: -4 },
  label: { fontSize: 12, fontFamily: f.semibold, color: c.text, marginTop: 2 },
  status: { fontSize: 11, lineHeight: 14, fontFamily: f.medium, textAlign: 'center' },
}));
