import { API_URL, CONFIG_ERROR } from '../constants/config.js';
import { authHeaders, session } from './session.js';
import { t } from '../i18n.js';

async function request(path, method = 'GET', data, signal) {
  if (CONFIG_ERROR) throw new Error(CONFIG_ERROR);
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort); if (signal?.aborted) abort();
  const timer = setTimeout(abort, 8000);
  try {
    const response = await fetch(`${API_URL}/api/inventory/${path}`, { method, signal: controller.signal,
      headers: authHeaders({ 'Content-Type': 'application/json' }), ...(data !== undefined ? { body: JSON.stringify(data) } : {}) });
    const body = await response.json();
    if (response.status === 401) session.expire();
    if (!response.ok || body.success !== true) throw new Error(body.error?.message || t('Lỗi kho hàng (HTTP {0}).', response.status));
    return body;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error(t('Yêu cầu đã hủy hoặc quá thời gian chờ.'));
    throw error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

const query = params => {
  const parts = Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

export const inventoryApi = {
  /** { data: sản phẩm (kèm issues), summary } */
  list: ({ filter, q } = {}, signal) => request(`products${query({ filter, q })}`, 'GET', undefined, signal),
  summary: async signal => (await request('summary', 'GET', undefined, signal)).data,
  get: async (id, signal) => (await request(`products/${encodeURIComponent(id)}`, 'GET', undefined, signal)).data,
  create: async product => (await request('products', 'POST', product)).data,
  update: async (id, product) => (await request(`products/${encodeURIComponent(id)}`, 'PATCH', product)).data,
  remove: async id => (await request(`products/${encodeURIComponent(id)}`, 'DELETE')).data,
  move: async (id, movement) => (await request(`products/${encodeURIComponent(id)}/movements`, 'POST', movement)).data,
  /** Tên các ảnh sản phẩm có trên máy chủ (backend/media/products). */
  images: async signal => (await request('images', 'GET', undefined, signal)).data,
  movements: async ({ productId, limit } = {}, signal) => (await request(`movements${query({ productId, limit })}`, 'GET', undefined, signal)).data,
};
