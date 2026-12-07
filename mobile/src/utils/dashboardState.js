import { alertLabels } from './alertData.js';
import { formatNumber } from './formatSensor.js';
import { t } from '../i18n.js';
export function connectionSummary(state) {
  if (state.connection !== 'connected') return { label: state.connection === 'connecting' || state.connection === 'reconnecting' ? t('Đang kết nối') : t('Mất kết nối'), tone: 'amber', ready: false };
  if (!state.system?.mqtt?.connected || !state.system?.mqtt?.subscribed) return { label: t('Chưa kết nối thiết bị'), tone: 'amber', ready: false };
  if (!state.reading || state.stale) return { label: t('Đang chờ dữ liệu mới'), tone: 'amber', ready: false };
  return { label: t('Đã kết nối'), tone: 'green', ready: true };
}
export function environmentSummary(state) {
  const { alerts, stale, connection } = state;
  if (alerts.active.length) return { label: t('Có cảnh báo cần chú ý'), tone: 'red' };
  if (alerts.loading || alerts.error || !alerts.settings) return { label: t('Chưa đồng bộ cảnh báo'), tone: 'amber' };
  if (!alerts.settings.sensorVerified) return { label: t('Chưa xác minh cảm biến'), tone: 'amber' };
  if (!alerts.settings.alertsEnabled) return { label: t('Giám sát chưa bật'), tone: 'amber' };
  if (connection !== 'connected' || stale || !state.reading || !connectionSummary(state).ready) return { label: t('Chưa có dữ liệu mới'), tone: 'amber' };
  if (alerts.quality?.status !== 'valid') return { label: t('Cần kiểm tra chất lượng dữ liệu'), tone: 'amber' };
  if (!['temperatureHigh', 'temperatureLow', 'humidityHigh', 'humidityLow'].some(key => alerts.settings[key]?.enabled)) return { label: t('Chưa bật quy tắc ngưỡng'), tone: 'amber' };
  return { label: t('Không có cảnh báo'), tone: 'green' };
}
/** Trả lời một câu: "Cửa hàng có ổn không?" (hiện ở chân thẻ chính của Trang chủ). */
export function verdict(state) {
  const link = connectionSummary(state);
  const active = state.alerts.active;
  if (state.connection !== 'connected') return { tone: 'amber', title: t('Mất kết nối với cửa hàng'), detail: t('Ứng dụng đang thử kết nối lại với máy chủ.') };
  if (active.length) {
    // Ưu tiên cảnh báo nghiêm trọng; cảnh báo chất lượng dữ liệu chỉ là "cần chú ý".
    const first = active.find(row => row.severity === 'critical') || active[0];
    const unit = first.type?.startsWith('humidity') ? '%' : '°C';
    const value = Number.isFinite(first.value) ? ` ${formatNumber(first.value)}${unit}` : '';
    const title = first.type === 'sensorQuality' ? first.message || t('Dữ liệu cảm biến chưa đáng tin') : `${alertLabels[first.type] || t('Có cảnh báo')}${value}`;
    return { tone: first.severity === 'critical' ? 'red' : 'amber', title,
      detail: active.length > 1 ? t('Và {0} cảnh báo khác đang hoạt động.', active.length - 1) : t('Mở Cảnh báo để xem và xác nhận.') };
  }
  if (!link.ready) return { tone: 'amber', title: link.label, detail: t('Chưa nhận được số đo mới từ ESP32.') };
  const env = environmentSummary(state);
  if (env.tone === 'green') return { tone: 'green', title: t('Cửa hàng ổn định'), detail: t('Nhiệt độ và độ ẩm trong ngưỡng, thiết bị đang gửi dữ liệu.') };
  return { tone: 'amber', title: env.label, detail: t('Dữ liệu vẫn được ghi, nhưng cảnh báo ngưỡng có thể chưa hoạt động.') };
}

/**
 * Chuỗi đường đi của dữ liệu: ESP32 → MQTT → Backend → MongoDB.
 * tone: green = chạy, amber = có vấn đề, red = hỏng, gray = chưa biết (chưa có trạng thái từ máy chủ).
 */
export function systemHealth(state) {
  const sys = state.system;
  const esp32 = !state.reading ? { tone: 'gray', status: t('Chưa có số đo') }
    : state.stale ? { tone: 'amber', status: t('Mất tín hiệu') } : { tone: 'green', status: t('Đang gửi') };
  const mqtt = !sys ? { tone: 'gray', status: t('Chưa rõ') }
    : !sys.mqtt?.connected ? { tone: 'red', status: t('Mất kết nối') }
    : !sys.mqtt?.subscribed ? { tone: 'amber', status: t('Chưa đăng ký') } : { tone: 'green', status: t('Đã kết nối') };
  const backend = state.connection === 'connected' ? { tone: 'green', status: 'Realtime' }
    : state.backendReachable ? { tone: 'amber', status: t('Chỉ REST') } : { tone: 'red', status: t('Không phản hồi') };
  const mongodb = !sys ? { tone: 'gray', status: t('Chưa rõ') }
    : sys.mongodb?.connected ? { tone: 'green', status: t('Đang lưu') } : { tone: 'red', status: t('Mất kết nối') };
  const nodes = [
    { key: 'esp32', label: 'ESP32', icon: 'hardware-chip-outline', ...esp32 },
    { key: 'mqtt', label: 'MQTT', icon: 'git-network-outline', ...mqtt },
    { key: 'backend', label: 'Backend', icon: 'server-outline', ...backend },
    { key: 'mongodb', label: 'MongoDB', icon: 'albums-outline', ...mongodb },
  ];
  const okCount = nodes.filter(node => node.tone === 'green').length;
  return { nodes, okCount, allOk: okCount === nodes.length };
}
