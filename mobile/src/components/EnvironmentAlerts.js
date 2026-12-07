import React from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Lamp, styles } from './Common';
import { alertLabels } from '../utils/alertData';
import { formatNumber } from '../utils/formatSensor';
import { t } from '../i18n.js';

/** Danh sách ngắn các cảnh báo đang hoạt động (bảng trạng thái phía trên đã nêu cái quan trọng nhất). */
export default function EnvironmentAlerts({ state, navigation }) {
  const rows = state.alerts.active;
  return <Card>
    <Text style={styles.heading}>{t('Cảnh báo đang hoạt động')}</Text>
    {rows.slice(0, 3).map(alert => {
      const unit = alert.type.startsWith('humidity') ? '%' : '°C';
      return <View key={alert._id} style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
        <Lamp tone={alert.severity === 'critical' ? 'red' : 'amber'} size={10} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.value}>{alertLabels[alert.type] || t('Cảnh báo cảm biến')}</Text>
          <Text style={styles.body}>{alert.type === 'sensorQuality' ? alert.message
            : t('Đo được {0}{1}, ngưỡng {2}{3}', formatNumber(alert.value), unit, formatNumber(alert.threshold), unit)}</Text>
        </View>
      </View>;
    })}
    {rows.length > 3 ? <Text style={styles.body}>{t('Còn')} {rows.length - 3} {t('cảnh báo khác.')}</Text> : null}
    <Button title={t('Mở cảnh báo')} variant="secondary" onPress={() => navigation.navigate('Alerts')} />
  </Card>;
}
