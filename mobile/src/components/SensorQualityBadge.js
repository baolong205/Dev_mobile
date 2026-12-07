import React from 'react';
import { Text } from 'react-native';
import { Badge, styles } from './Common';
import { t } from '../i18n.js';
export default function SensorQualityBadge({ quality, settings, stale }) {
  const problem = ['invalid', 'suspect'].includes(quality?.status);
  const verified = settings?.sensorVerified === true;
  const valid = verified && quality?.status === 'valid';
  return <><Badge tone={stale || !valid ? 'amber' : 'green'}
    label={stale ? t('Dữ liệu đã cũ / chưa có số đo mới') : problem ? quality.status === 'invalid' ? t('Dữ liệu không hợp lệ') : t('Dữ liệu đáng ngờ') : !verified ? t('Chưa kiểm định cảm biến') : valid ? t('Đã kiểm định · mẫu hợp lệ') : t('Đã xác nhận kiểm định · chờ đánh giá mẫu')} />
    {!verified ? <Text style={styles.body}>{t('Cảm biến nhiệt độ, độ ẩm chưa được kiểm định. Cảnh báo vượt ngưỡng hiện chưa được kích hoạt.')}</Text> : null}
    {quality?.reasons?.map(reason => <Text key={reason} style={styles.body}>{reason}</Text>)}</>;
}