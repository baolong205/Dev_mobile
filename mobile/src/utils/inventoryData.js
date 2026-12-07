import { t } from '../i18n.js';

const DAY = 86400000;

/** Nhãn + tông màu cho từng vấn đề backend trả về. */
export const ISSUES = {
  out: { label: 'Hết hàng', tone: 'red' },
  low: { label: 'Sắp hết', tone: 'amber' },
  expired: { label: 'Đã hết hạn', tone: 'red' },
  expiring: { label: 'Sắp hết hạn', tone: 'amber' },
  tooHot: { label: 'Quá nóng', tone: 'red' },
  tooCold: { label: 'Quá lạnh', tone: 'blue' },
  tooHumid: { label: 'Quá ẩm', tone: 'amber' },
};
export const issueLabel = issue => t(ISSUES[issue]?.label || issue);
export const issueTone = issue => ISSUES[issue]?.tone || 'gray';

export const FILTERS = [['all', 'Tất cả'], ['low', 'Sắp hết hàng'], ['expiring', 'Hạn sử dụng'], ['risk', 'Bảo quản']];

export const REASONS = { in: ['purchase', 'return', 'adjust'], out: ['sale', 'damaged', 'expired', 'adjust'] };
const REASON_LABELS = { purchase: 'Nhập hàng', return: 'Khách trả', adjust: 'Điều chỉnh', sale: 'Bán hàng', damaged: 'Hư hỏng', expired: 'Hết hạn' };
export const reasonLabel = reason => t(REASON_LABELS[reason] || reason);

export function formatMoney(value) {
  return Number.isFinite(value) ? `${Math.round(value).toLocaleString('vi-VN')} đ` : '--';
}

/** Số ngày còn lại tới hạn dùng (âm = đã quá hạn), hoặc null. */
export function daysLeft(expiryDate, now = Date.now()) {
  const time = expiryDate ? Date.parse(expiryDate) : NaN;
  return Number.isFinite(time) ? Math.ceil((time - now) / DAY) : null;
}
export function expiryText(expiryDate, now = Date.now()) {
  const days = daysLeft(expiryDate, now);
  if (days === null) return t('Không có hạn dùng');
  if (days < 0) return t('Quá hạn {0} ngày', -days);
  if (days === 0) return t('Hết hạn hôm nay');
  return t('Còn {0} ngày', days);
}

/** Một dòng mô tả điều kiện bảo quản: "2–8 °C · ≤ 70 %". */
export function storageText(storage = {}) {
  const { tempMin = null, tempMax = null, humidityMax = null } = storage || {};
  const parts = [];
  if (tempMin !== null && tempMax !== null) parts.push(`${tempMin}–${tempMax} °C`);
  else if (tempMax !== null) parts.push(`≤ ${tempMax} °C`);
  else if (tempMin !== null) parts.push(`≥ ${tempMin} °C`);
  if (humidityMax !== null) parts.push(`≤ ${humidityMax} %`);
  return parts.length ? parts.join(' · ') : t('Không yêu cầu');
}

const asText = value => (value === null || value === undefined ? '' : String(value));
/** Sản phẩm → các ô nhập dạng chuỗi của form. */
export function productForm(product = {}) {
  return {
    name: product.name || '', sku: product.sku || '', category: product.category || '', unit: product.unit || t('cái'),
    price: asText(product.price ?? ''), quantity: asText(product.quantity ?? ''), minQuantity: asText(product.minQuantity ?? ''),
    expiryDate: product.expiryDate ? new Date(product.expiryDate).toISOString().slice(0, 10) : '',
    tempMin: asText(product.storage?.tempMin), tempMax: asText(product.storage?.tempMax), humidityMax: asText(product.storage?.humidityMax),
    note: product.note || '', image: product.image || null,
  };
}

const fail = message => { throw new Error(message); };
function number(text, label, { integer = false, optional = false } = {}) {
  const value = String(text ?? '').trim().replace(',', '.');
  if (!value) return optional ? null : 0;
  if (!/^-?\d+(\.\d+)?$/.test(value)) fail(t('{0} phải là số.', label));
  const parsed = Number(value);
  if (integer && !Number.isInteger(parsed)) fail(t('{0} phải là số nguyên.', label));
  return parsed;
}

/** Form → dữ liệu gửi backend. `editing` = không gửi số lượng (tồn kho đổi qua phiếu nhập/xuất). */
export function productPayload(form, { editing = false } = {}) {
  const name = form.name.trim();
  if (!name) fail(t('Nhập tên sản phẩm.'));
  const expiry = form.expiryDate.trim();
  if (expiry && (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !Number.isFinite(Date.parse(expiry)))) fail(t('Hạn sử dụng theo dạng YYYY-MM-DD.'));
  const payload = {
    name, sku: form.sku.trim() || null, category: form.category.trim(), unit: form.unit.trim() || t('cái'),
    price: number(form.price, t('Giá bán')), minQuantity: number(form.minQuantity, t('Tồn tối thiểu'), { integer: true }),
    expiryDate: expiry || null, note: form.note.trim(), image: form.image || null,
    storage: { tempMin: number(form.tempMin, t('Nhiệt độ thấp nhất'), { optional: true }),
      tempMax: number(form.tempMax, t('Nhiệt độ cao nhất'), { optional: true }),
      humidityMax: number(form.humidityMax, t('Độ ẩm cao nhất'), { optional: true }) },
  };
  if (payload.price < 0 || payload.minQuantity < 0) fail(t('Giá và tồn tối thiểu không được âm.'));
  if (!editing) {
    payload.quantity = number(form.quantity, t('Số lượng ban đầu'), { integer: true });
    if (payload.quantity < 0) fail(t('Số lượng không được âm.'));
  }
  return payload;
}

/** Mục kho cho chuông thông báo: bảo quản, sắp hết hàng, hạn dùng. */
export function inventoryNotices(summary) {
  if (!summary) return [];
  const items = [];
  if (summary.risk > 0) {
    const env = summary.environment;
    const where = env ? [env.temperature !== null ? `${env.temperature} °C` : null, env.humidity !== null ? `${env.humidity} %` : null].filter(Boolean).join(', ') : '';
    items.push({ id: 'inv-risk', kind: 'inventory', tone: 'red', filter: 'risk', heading: t('Bảo quản hàng hóa'),
      title: t('{0}: {1} sản phẩm vượt điều kiện bảo quản ({2})', where, summary.risk, summary.atRisk.slice(0, 3).map(p => p.name).join(', ')) });
  }
  if (summary.low > 0) items.push({ id: 'inv-low', kind: 'inventory', tone: 'amber', filter: 'low', heading: t('Tồn kho'), title: t('{0} sản phẩm sắp hết hoặc đã hết hàng', summary.low) });
  if (summary.expiring > 0) items.push({ id: 'inv-exp', kind: 'inventory', tone: 'amber', filter: 'expiring', heading: t('Hạn sử dụng'), title: t('{0} sản phẩm sắp hết hạn hoặc đã hết hạn', summary.expiring) });
  return items;
}
