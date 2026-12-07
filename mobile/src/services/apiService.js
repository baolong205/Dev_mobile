import { API_URL, CONFIG_ERROR } from '../constants/config.js';
import { normalizeReading, normalizeStatus } from '../utils/formatSensor.js';
import { rangeQuery } from '../utils/timeRange.js';
import { authHeaders, session } from './session.js';
import { t } from '../i18n.js';

async function request(route, options = {}) {
  if (CONFIG_ERROR) throw new Error(CONFIG_ERROR);
  const controller = new AbortController();
  const abort = () => controller.abort();
  options.signal?.addEventListener('abort', abort);
  if (options.signal?.aborted) controller.abort();
  const timer = setTimeout(abort, 8000);
  try {
    const response = await fetch(`${API_URL}/api/${route}`, { signal: controller.signal, headers: authHeaders() });
    const body = await response.json();
    if (response.status === 401) {
      session.expire();
      throw Object.assign(new Error(t('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.')), { status: 401 });
    }
    if (options.empty404 && response.status === 404 && body.error?.code === 'NO_SENSOR_DATA') return null;
    if (options.health && (response.status === 200 || response.status === 503) && normalizeStatus(body.data)) return body.data;
    if (!response.ok || body.success !== true) {
      const error = new Error(response.status === 503 ? t('Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại.') : t('Không tải được dữ liệu (HTTP {0}).', response.status));
      error.status = response.status;
      throw error;
    }
    return body;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error(t('Yêu cầu đã hủy hoặc quá thời gian chờ.'));
    if (error instanceof TypeError) throw new Error(t('Không kết nối được Backend. Kiểm tra Wi-Fi, IP và cổng.'));
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
export const api = {
  async latest(signal) {
    const body = await request('sensors/latest', { empty404: true, signal });
    if (!body) return null;
    const reading = normalizeReading(body.data);
    if (!reading) throw new Error(t('Bản ghi cảm biến không đúng cấu trúc.'));
    return reading;
  },
  health: signal => request('health', { health: true, signal }),
  async history(page = 1, signal, range) {
    const body = await request(`sensors/history?page=${page}&limit=20${rangeQuery(range)}`, { signal });
    if (!Array.isArray(body.data) || !Number.isInteger(body.page) || !Number.isInteger(body.totalPages) ||
      !Number.isInteger(body.total) || body.data.some(row => !normalizeReading(row) || typeof row._id !== 'string')) {
      throw new Error(t('Phản hồi lịch sử không đúng cấu trúc.'));
    }
    return body;
  },
  async motion(page = 1, signal, range) {
    const body = await request(`sensors/motion?page=${page}&limit=20${rangeQuery(range)}`, { signal });
    if (!Array.isArray(body.data) || !Number.isInteger(body.page) || !Number.isInteger(body.totalPages) || !Number.isInteger(body.total) || body.data.some(row => !normalizeReading(row) || typeof row._id !== 'string')) throw new Error(t('Lịch sử chuyển động không đúng cấu trúc.'));
    return body;
  },
  async report(range, signal) {
    const body = await request(`sensors/report?${rangeQuery(range).slice(1)}`, { signal });
    const value = body.data;
    if (!value || !Array.isArray(value.series) || !Number.isInteger(value.total) || !value.temperature || !value.humidity || !value.alerts || !Number.isFinite(Date.parse(value.from)) || !Number.isFinite(Date.parse(value.to))) throw new Error(t('Báo cáo không đúng cấu trúc.'));
    return value;
  },
  async stats(signal) {
    const value = (await request('sensors/stats', { signal })).data;
    if (!value || !Number.isInteger(value.total) || !value.temperature || !value.humidity) {
      throw new Error(t('Phản hồi thống kê không đúng cấu trúc.'));
    }
    return value;
  },
};