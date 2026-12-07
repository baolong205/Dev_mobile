import { formatNumber } from './formatSensor.js';
import { mapSignals } from './liveStore.js';
import { t, tr } from '../i18n.js';

/** Bộ lọc dạng tab chữ ở Trang chủ: mỗi bộ lọc chọn những thẻ cảm biến nào hiện ra. */
export const HOME_FILTERS = tr([
  { key: 'all', label: 'Tất cả', kinds: ['temperature', 'humidity', 'motion', 'light'] },
  { key: 'env', label: 'Môi trường', kinds: ['temperature', 'humidity'] },
  { key: 'light', label: 'Đèn', kinds: ['light'] },
  { key: 'security', label: 'An ninh', kinds: ['motion'] },
]);

/** Thông tin cố định của từng loại cảm biến: tên, nguồn, biểu tượng, cặp màu pastel (nền, đậm). */
export const SENSORS = tr({
  temperature: { title: 'Nhiệt độ', source: 'Cảm biến DHT22', icon: 'thermometer', palette: ['#FFD3BD', '#F59A72'] },
  humidity: { title: 'Độ ẩm', source: 'Cảm biến DHT22', icon: 'water', palette: ['#B6E6EC', '#4FB8C9'] },
  motion: { title: 'Chuyển động', source: 'Cảm biến PIR', icon: 'walk', palette: ['#F9C8D3', '#E56F8C'] },
  light: { title: 'Đèn báo', source: 'LED xanh · LED đỏ', icon: 'bulb', palette: ['#D9D5FA', '#7C6FE0'] },
});

export function lightLabel(green, red) {
  if (green == null && red == null) return t('Chưa rõ');
  if (green && red) return t('Cả hai');
  return green ? t('Xanh') : red ? t('Đỏ') : t('Tắt');
}

/** Giá trị hiện tại của một thẻ cảm biến. Dữ liệu cũ (stale) vẫn hiện số nhưng ghi rõ "Dữ liệu cũ". */
export function sensorCard(kind, state) {
  const meta = SENSORS[kind];
  if (!meta) return null;
  const { reading, stale } = state;
  const freshness = !reading ? t('Chưa có dữ liệu') : stale ? t('Dữ liệu cũ') : 'Realtime';
  if (kind === 'temperature' || kind === 'humidity') {
    return { kind, ...meta, value: formatNumber(reading?.[kind]), unit: kind === 'temperature' ? '°C' : '%', status: freshness };
  }
  const signals = mapSignals(state);
  if (kind === 'motion') {
    return { kind, ...meta, value: signals.motion == null ? t('Chưa rõ') : signals.motion ? t('Có người') : t('Yên tĩnh'), unit: '', status: freshness };
  }
  const mode = state.ledState?.mode;
  return { kind, ...meta, value: lightLabel(signals.ledGreen, signals.ledRed), unit: '',
    status: mode === 'auto' ? t('Tự động') : mode === 'manual' ? t('Bằng tay') : t('Chờ ESP32') };
}

export function sensorCards(filterKey, state) {
  const filter = HOME_FILTERS.find(item => item.key === filterKey) || HOME_FILTERS[0];
  return filter.kinds.map(kind => sensorCard(kind, state));
}

const EVENT_KIND = message => (/chuyển động|motion/i.test(message) ? 'motion' : /lệnh|LED|đèn|light|command/i.test(message) ? 'light' : 'info');

/**
 * Mục "Gần đây": gộp hoạt động trong phiên (chuyển động, lệnh đèn) và cảnh báo đang hoạt động,
 * mới nhất trước, tối đa `limit` mục.
 */
export function recentItems(events = [], activeAlerts = [], limit = 8) {
  const items = [
    ...events.map(event => ({ id: `e${event.id}`, kind: EVENT_KIND(event.message), title: event.message, at: event.at })),
    ...activeAlerts.map(alert => ({ id: `a${alert._id}`, kind: 'alert', title: alert.message || t('Cảnh báo'), at: alert.startedAt,
      tone: alert.severity === 'critical' ? 'red' : 'amber' })),
  ].filter(item => Number.isFinite(Date.parse(item.at)));
  return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}
