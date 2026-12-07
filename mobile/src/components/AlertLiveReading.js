import React from 'react';
import { Text, View } from 'react-native';
import { useSmartStore } from '../hooks/SmartStoreContext';
import { formatNumber, formatTime } from '../utils/formatSensor';
import { liveAlertReading } from '../utils/alertData';
import { Badge, Row, styles } from './Common';
import { colors as c } from '../constants/theme';
import { t } from '../i18n.js';
export default function AlertLiveReading({ alert }) {
  const state = useSmartStore();
  const live = liveAlertReading(alert, state);
  if (!live) return null;
  return <View style={{ backgroundColor: c.blueSoft, padding: 14, borderRadius: 16, gap: 8 }}>
    <Row label={live.field === 'humidity' ? t('Độ ẩm hiện tại') : t('Nhiệt độ hiện tại')} value={`${formatNumber(live.value)} ${live.unit}`} />
    <Badge label={live.status} tone={live.eligible ? 'green' : 'amber'} />
    <Text style={[styles.body, { fontSize: 12 }]}>{t('Nhận mẫu:')} {formatTime(state.reading?.receivedAt)}</Text>
    {live.rule ? <><Row label={t('Ngưỡng kích hoạt hiện tại')} value={`${live.rule.trigger} ${live.unit}`} />
      <Row label={t('Ngưỡng kết thúc hiện tại')} value={`${live.rule.clear} ${live.unit}`} />
      <Text style={[styles.body, { fontSize: 12 }]}>{t('Giám sát')} {state.alerts.settings.alertsEnabled ? t('đang bật') : t('đang tắt')} {t('· Quy tắc')} {live.rule.enabled ? t('đang bật') : t('đang tắt')}.</Text>
      {!state.alerts.settings.alertsEnabled || !live.rule.enabled ? <Text style={[styles.body, { color: c.amber, fontSize: 12 }]}>{t('Đang tạm dừng xét kết thúc cảnh báo. Vào Cài đặt → Cài đặt cảnh báo, bật giám sát và bật lại loại cảnh báo này, sau đó lưu. Tắt quy tắc không kết thúc sự cố đang hoạt động.')}</Text> : null}
      <Text style={[styles.body, { fontSize: 12 }]}>{t('Khi giám sát và quy tắc đều bật, cần')} {state.alerts.settings.consecutiveReadings} {t('mẫu mới liên tiếp đủ điều kiện với')} {live.field === 'humidity' ? t('độ ẩm') : t('nhiệt độ')} {alert.type.endsWith('Low') ? '≥' : '≤'} {live.rule.clear} {live.unit} {t('để xác nhận kết thúc. Sau đó nút xóa mới được mở khóa.')}</Text></> : null}
  </View>;
}