const mongoose = require('mongoose');
const { httpError, requireDatabase } = require('./sensorService');

const DAY = 86400000;
const EXPIRING_DAYS = 7;
const READING_FRESH_MS = 5 * 60 * 1000; // số đo cũ hơn thì không dùng để kết luận điều kiện bảo quản
const STORAGE_CHECK_MS = 30000;
const STORAGE_NOTIFY_COOLDOWN_MS = 30 * 60 * 1000;
const EXPIRY_CHECK_MS = 60 * 60 * 1000;
const MAX_PRODUCTS = 500;
const FILTERS = ['all', 'low', 'expiring', 'risk'];
const IN_REASONS = ['purchase', 'return', 'adjust'];
const OUT_REASONS = ['sale', 'damaged', 'expired', 'adjust'];
const FIELDS = ['name', 'sku', 'category', 'unit', 'price', 'quantity', 'minQuantity', 'expiryDate', 'storage', 'note', 'image'];
const IMAGE_NAME = /^[a-z0-9][a-z0-9-]{0,70}\.(jpg|jpeg|png|webp)$/;
const STORAGE_FIELDS = ['tempMin', 'tempMax', 'humidityMax'];

const bad = message => httpError(400, 'INVALID_PRODUCT', message);
const plainObject = value => value && typeof value === 'object' && !Array.isArray(value);
const isId = id => typeof id === 'string' && /^[a-f\d]{24}$/i.test(id);

function text(value, name, { max, min = 0 }) {
  if (typeof value !== 'string') throw bad(`${name} phải là chuỗi.`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) throw bad(`${name} dài ${min}–${max} ký tự.`);
  return trimmed;
}
function count(value, name) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 10_000_000) throw bad(`${name} phải là số nguyên từ 0.`);
  return value;
}
function limit(value, name, low, high) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) throw bad(`${name} phải là số trong khoảng ${low}–${high}.`);
  return value;
}

function checkRange(storage) {
  if (storage.tempMin != null && storage.tempMax != null && storage.tempMin > storage.tempMax) throw bad('Nhiệt độ thấp nhất phải nhỏ hơn cao nhất.');
}

/** Kiểm tra dữ liệu sản phẩm từ client. `partial` = sửa (không bắt buộc tên, không cho sửa tồn kho trực tiếp). */
function validateProduct(input, { partial = false } = {}) {
  if (!plainObject(input)) throw bad('Dữ liệu sản phẩm không hợp lệ.');
  const unknown = Object.keys(input).filter(key => !FIELDS.includes(key));
  if (unknown.length) throw bad(`Không nhận trường: ${unknown.join(', ')}.`);
  if (partial && input.quantity !== undefined) throw bad('Tồn kho chỉ thay đổi qua phiếu nhập/xuất.');
  const out = {};
  if (!partial || input.name !== undefined) out.name = text(input.name, 'Tên sản phẩm', { min: 1, max: 80 });
  if (input.sku !== undefined) out.sku = input.sku === null || input.sku === '' ? null : text(input.sku, 'Mã sản phẩm', { max: 40 }) || null;
  if (input.category !== undefined) out.category = text(input.category, 'Nhóm hàng', { max: 40 });
  if (input.unit !== undefined) out.unit = text(input.unit, 'Đơn vị', { min: 1, max: 16 });
  if (input.note !== undefined) out.note = text(input.note, 'Ghi chú', { max: 300 });
  if (input.image !== undefined) {
    if (input.image !== null && input.image !== '' && (typeof input.image !== 'string' || !IMAGE_NAME.test(input.image))) throw bad('Ảnh sản phẩm không hợp lệ.');
    out.image = input.image || null;
  }
  if (input.price !== undefined) {
    if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price < 0 || input.price > 1e9) throw bad('Giá phải là số từ 0.');
    out.price = input.price;
  }
  if (input.quantity !== undefined) out.quantity = count(input.quantity, 'Số lượng');
  if (input.minQuantity !== undefined) out.minQuantity = count(input.minQuantity, 'Mức tồn tối thiểu');
  if (input.expiryDate !== undefined) {
    if (input.expiryDate === null || input.expiryDate === '') out.expiryDate = null;
    else {
      const time = typeof input.expiryDate === 'string' ? Date.parse(input.expiryDate) : NaN;
      if (!Number.isFinite(time)) throw bad('Hạn sử dụng không hợp lệ (YYYY-MM-DD).');
      out.expiryDate = new Date(time);
    }
  }
  if (input.storage !== undefined) {
    if (input.storage === null) out.storage = { tempMin: null, tempMax: null, humidityMax: null };
    else {
      if (!plainObject(input.storage) || Object.keys(input.storage).some(key => !STORAGE_FIELDS.includes(key))) throw bad('Điều kiện bảo quản không hợp lệ.');
      // Chỉ giữ các giới hạn được gửi lên: sửa một giới hạn không xóa giới hạn khác.
      const ranges = { tempMin: ['Nhiệt độ thấp nhất', -40, 80], tempMax: ['Nhiệt độ cao nhất', -40, 80], humidityMax: ['Độ ẩm cao nhất', 0, 100] };
      const storage = {};
      for (const [field, [name, low, high]] of Object.entries(ranges)) {
        if (input.storage[field] !== undefined) storage[field] = limit(input.storage[field], name, low, high);
      }
      checkRange(storage);
      out.storage = storage;
    }
  }
  return out;
}

/** Phiếu nhập/xuất: loại, lý do khớp loại, số lượng nguyên dương. */
function validateMovement(input) {
  if (!plainObject(input)) throw httpError(400, 'INVALID_MOVEMENT', 'Phiếu kho không hợp lệ.');
  const { type, reason, quantity, note = '' } = input;
  if (!['in', 'out'].includes(type)) throw httpError(400, 'INVALID_MOVEMENT', 'Loại phiếu phải là nhập (in) hoặc xuất (out).');
  if (!(type === 'in' ? IN_REASONS : OUT_REASONS).includes(reason)) throw httpError(400, 'INVALID_MOVEMENT', 'Lý do không khớp loại phiếu.');
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1_000_000) throw httpError(400, 'INVALID_MOVEMENT', 'Số lượng phải là số nguyên dương.');
  if (typeof note !== 'string' || note.length > 300) throw httpError(400, 'INVALID_MOVEMENT', 'Ghi chú tối đa 300 ký tự.');
  return { type, reason, quantity, note: note.trim() };
}

/** Môi trường hiện tại từ một bản ghi cảm biến, hoặc null nếu không có/đã cũ. */
function environmentOf(reading, now = Date.now()) {
  if (!reading) return null;
  const at = Date.parse(reading.receivedAt);
  if (!Number.isFinite(at) || now - at > READING_FRESH_MS) return null;
  const temperature = Number.isFinite(reading.temperature) ? reading.temperature : null;
  const humidity = Number.isFinite(reading.humidity) ? reading.humidity : null;
  return temperature === null && humidity === null ? null : { temperature, humidity, at: new Date(at).toISOString() };
}

/**
 * Vấn đề của một sản phẩm: out (hết hàng), low (dưới mức tối thiểu), expired, expiring (≤ 7 ngày),
 * tooHot / tooCold / tooHumid (môi trường hiện tại vượt điều kiện bảo quản).
 */
function productIssues(product, env, now = Date.now()) {
  const issues = [];
  if (product.quantity <= 0) issues.push('out');
  else if (product.minQuantity > 0 && product.quantity <= product.minQuantity) issues.push('low');
  const expiry = product.expiryDate ? new Date(product.expiryDate).getTime() : NaN;
  if (Number.isFinite(expiry) && product.quantity > 0) {
    if (expiry < now) issues.push('expired');
    else if (expiry - now <= EXPIRING_DAYS * DAY) issues.push('expiring');
  }
  const storage = product.storage || {};
  if (env && product.quantity > 0) {
    if (env.temperature !== null && storage.tempMax !== null && storage.tempMax !== undefined && env.temperature > storage.tempMax) issues.push('tooHot');
    if (env.temperature !== null && storage.tempMin !== null && storage.tempMin !== undefined && env.temperature < storage.tempMin) issues.push('tooCold');
    if (env.humidity !== null && storage.humidityMax !== null && storage.humidityMax !== undefined && env.humidity > storage.humidityMax) issues.push('tooHumid');
  }
  return issues;
}
const RISK = new Set(['tooHot', 'tooCold', 'tooHumid']);
const isLow = issues => issues.includes('out') || issues.includes('low');
const isExpiring = issues => issues.includes('expired') || issues.includes('expiring');
const isRisk = issues => issues.some(issue => RISK.has(issue));

function summarize(products, env) {
  const value = products.reduce((sum, p) => sum + p.quantity * (p.price || 0), 0);
  return {
    total: products.length, units: products.reduce((sum, p) => sum + p.quantity, 0), value,
    low: products.filter(p => isLow(p.issues)).length,
    expiring: products.filter(p => isExpiring(p.issues)).length,
    risk: products.filter(p => isRisk(p.issues)).length,
    atRisk: products.filter(p => isRisk(p.issues)).map(p => ({ _id: p._id, name: p.name, issues: p.issues.filter(i => RISK.has(i)) })),
    environment: env,
  };
}

const names = list => list.slice(0, 3).map(p => p.name).join(', ') + (list.length > 3 ? '…' : '');
const fmt = value => (Math.round(value * 10) / 10).toLocaleString('vi-VN');

function createInventory({ repo = mongoRepository(), getLatest = async () => null, notify = () => {}, onChange = () => {},
  now = Date.now, timers = true } = {}) {
  let lastReading = null, lastStorageCheck = 0, riskyIds = '', lastStorageNotice = -Infinity, checking = false;
  const expiryNotified = new Set();
  const safe = fn => { try { fn(); } catch { /* kênh phụ */ } };

  async function environment() {
    if (lastReading) { const env = environmentOf(lastReading, now()); if (env) return env; }
    try { return environmentOf(await getLatest(), now()); } catch { return null; }
  }
  async function annotated() {
    const [products, env] = await Promise.all([repo.list(), environment()]);
    const time = now();
    return { env, products: products.map(p => ({ ...p, issues: productIssues(p, env, time) })) };
  }

  async function checkStorage() {
    if (checking) return; checking = true;
    try {
      const { products, env } = await annotated();
      const risky = products.filter(p => isRisk(p.issues));
      const ids = risky.map(p => String(p._id)).sort().join(',');
      if (ids === riskyIds) return;
      const added = risky.some(p => !riskyIds.split(',').includes(String(p._id)));
      riskyIds = ids;
      safe(onChange);
      if (added && risky.length && now() - lastStorageNotice >= STORAGE_NOTIFY_COOLDOWN_MS) {
        lastStorageNotice = now();
        const where = [env?.temperature !== null && env?.temperature !== undefined ? `${fmt(env.temperature)}°C` : null,
          env?.humidity !== null && env?.humidity !== undefined ? `${fmt(env.humidity)}%` : null].filter(Boolean).join(', ');
        safe(() => notify({ title: 'Hàng hóa ngoài điều kiện bảo quản',
          body: `${where}: ${risky.length} sản phẩm vượt điều kiện bảo quản (${names(risky)}).`, data: { screen: 'Inventory', filter: 'risk' } }));
      }
    } catch { /* MongoDB chưa sẵn sàng: thử lại ở lần đo sau */ } finally { checking = false; }
  }

  async function checkExpiry() {
    try {
      const { products } = await annotated();
      const day = new Date(now()).toISOString().slice(0, 10);
      const fresh = products.filter(p => isExpiring(p.issues) && !expiryNotified.has(`${p._id}:${day}`));
      if (!fresh.length) return;
      fresh.forEach(p => expiryNotified.add(`${p._id}:${day}`));
      if (expiryNotified.size > 5000) expiryNotified.clear();
      const expired = fresh.filter(p => p.issues.includes('expired')).length;
      safe(() => notify({ title: 'Hàng sắp hết hạn',
        body: `${fresh.length} sản phẩm ${expired ? `(${expired} đã hết hạn) ` : ''}cần kiểm tra hạn dùng: ${names(fresh)}.`, data: { screen: 'Inventory', filter: 'expiring' } }));
    } catch { /* thử lại lần sau */ }
  }
  const expiryTimer = timers ? setInterval(() => void checkExpiry(), EXPIRY_CHECK_MS) : null;
  expiryTimer?.unref?.();
  const firstExpiry = timers ? setTimeout(() => void checkExpiry(), 15000) : null;
  firstExpiry?.unref?.();

  const changed = () => { lastStorageCheck = 0; safe(onChange); };

  return {
    /** Số đo cảm biến mới: kiểm tra điều kiện bảo quản (tối đa mỗi 30 giây). */
    ingest(reading, metadata = {}) {
      if (metadata.retained || !reading) return;
      lastReading = reading;
      if (now() - lastStorageCheck < STORAGE_CHECK_MS) return;
      lastStorageCheck = now();
      return checkStorage();
    },
    async list(query = {}) {
      const filter = query.filter === undefined ? 'all' : query.filter;
      if (!FILTERS.includes(filter)) throw httpError(400, 'INVALID_FILTER', 'Bộ lọc không hợp lệ.');
      if (query.q !== undefined && (typeof query.q !== 'string' || query.q.length > 80)) throw httpError(400, 'INVALID_QUERY', 'Từ khóa không hợp lệ.');
      const { products, env } = await annotated();
      const q = (query.q || '').trim().toLocaleLowerCase('vi');
      const match = p => !q || [p.name, p.sku, p.category].some(value => (value || '').toLocaleLowerCase('vi').includes(q));
      const keep = { all: () => true, low: p => isLow(p.issues), expiring: p => isExpiring(p.issues), risk: p => isRisk(p.issues) }[filter];
      return { data: products.filter(p => keep(p) && match(p)), summary: summarize(products, env) };
    },
    async summary() { const { products, env } = await annotated(); return summarize(products, env); },
    async get(id) {
      if (!isId(id)) throw httpError(400, 'INVALID_ID', 'Mã sản phẩm không hợp lệ.');
      const product = await repo.get(id);
      if (!product) throw httpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      const env = await environment();
      return { ...product, issues: productIssues(product, env, now()) };
    },
    async create(input, user) {
      const doc = validateProduct(input);
      if ((await repo.count()) >= MAX_PRODUCTS) throw httpError(409, 'TOO_MANY_PRODUCTS', `Tối đa ${MAX_PRODUCTS} sản phẩm.`);
      const product = await repo.create(doc);
      if (product.quantity > 0) {
        await repo.record({ productId: product._id, productName: product.name, type: 'in', reason: 'adjust', quantity: product.quantity,
          balance: product.quantity, note: 'Tồn đầu kỳ', user: user || null });
      }
      changed();
      return product;
    },
    async update(id, input) {
      if (!isId(id)) throw httpError(400, 'INVALID_ID', 'Mã sản phẩm không hợp lệ.');
      const set = validateProduct(input, { partial: true });
      if (set.storage) {
        const current = await repo.get(id);
        if (!current) throw httpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
        checkRange({ ...(current.storage || {}), ...set.storage });
      }
      const product = await repo.update(id, set);
      if (!product) throw httpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      changed();
      return product;
    },
    async remove(id) {
      if (!isId(id)) throw httpError(400, 'INVALID_ID', 'Mã sản phẩm không hợp lệ.');
      if (!(await repo.remove(id))) throw httpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      changed();
      return { removed: true };
    },
    /** Nhập/xuất kho nguyên tử: xuất quá tồn bị từ chối (409), không bao giờ âm kho. */
    async move(id, input, user) {
      if (!isId(id)) throw httpError(400, 'INVALID_ID', 'Mã sản phẩm không hợp lệ.');
      const movement = validateMovement(input);
      const before = await repo.get(id);
      if (!before) throw httpError(404, 'PRODUCT_NOT_FOUND', 'Không tìm thấy sản phẩm.');
      const product = await repo.adjust(id, movement.type === 'in' ? movement.quantity : -movement.quantity);
      if (!product) throw httpError(409, 'INSUFFICIENT_STOCK', `Không đủ hàng để xuất (còn ${before.quantity} ${before.unit}).`);
      const row = await repo.record({ productId: product._id, productName: product.name, ...movement, balance: product.quantity, user: user || null });
      if (movement.type === 'out' && product.minQuantity > 0 && product.quantity <= product.minQuantity && product.quantity + movement.quantity > product.minQuantity) {
        safe(() => notify({ title: product.quantity === 0 ? 'Hết hàng' : 'Sắp hết hàng',
          body: `${product.name} còn ${product.quantity} ${product.unit} (tối thiểu ${product.minQuantity}).`, data: { screen: 'Inventory', productId: String(product._id) } }));
      }
      changed();
      return { product, movement: row };
    },
    async movements(query = {}) {
      if (query.productId !== undefined && !isId(query.productId)) throw httpError(400, 'INVALID_ID', 'Mã sản phẩm không hợp lệ.');
      const size = query.limit === undefined ? 30 : Number(query.limit);
      if (!Number.isSafeInteger(size) || size < 1 || size > 100) throw httpError(400, 'INVALID_LIMIT', 'limit phải từ 1 đến 100.');
      return repo.movements({ productId: query.productId, limit: size });
    },
    checkStorage, checkExpiry,
    close() { if (expiryTimer) clearInterval(expiryTimer); if (firstExpiry) clearTimeout(firstExpiry); },
  };
}

function mongoRepository() {
  const Product = () => require('../models/Product');
  const Movement = () => require('../models/StockMovement');
  const duplicate = error => {
    if (error?.code === 11000) throw httpError(409, 'DUPLICATE_SKU', 'Mã sản phẩm đã tồn tại.');
    if (error?.name === 'ValidationError') throw bad('Dữ liệu sản phẩm không hợp lệ.');
    throw error;
  };
  return {
    list: () => { requireDatabase(); return Product().find().sort({ name: 1 }).limit(MAX_PRODUCTS).maxTimeMS(5000).lean(); },
    count: () => { requireDatabase(); return Product().estimatedDocumentCount(); },
    get: id => { requireDatabase(); return Product().findById(id).lean(); },
    async create(doc) { requireDatabase(); try { return (await Product().create(doc)).toObject(); } catch (error) { return duplicate(error); } },
    async update(id, set) {
      requireDatabase();
      const update = {};
      for (const [key, value] of Object.entries(set)) {
        if (key === 'storage') for (const [field, limitValue] of Object.entries(value)) update[`storage.${field}`] = limitValue;
        else update[key] = value;
      }
      try { return await Product().findByIdAndUpdate(id, { $set: update }, { new: true, runValidators: true }).lean(); } catch (error) { return duplicate(error); }
    },
    async remove(id) { requireDatabase(); return (await Product().deleteOne({ _id: id })).deletedCount > 0; },
    adjust(id, delta) {
      requireDatabase();
      const guard = delta < 0 ? { quantity: { $gte: -delta } } : {};
      return Product().findOneAndUpdate({ _id: id, ...guard }, { $inc: { quantity: delta } }, { new: true }).lean();
    },
    async record(doc) { return (await Movement().create(doc)).toObject(); },
    movements({ productId, limit: size }) {
      requireDatabase();
      return Movement().find(productId ? { productId: new mongoose.Types.ObjectId(productId) } : {}).sort({ createdAt: -1, _id: -1 }).limit(size).lean();
    },
  };
}

module.exports = { IMAGE_NAME, createInventory, validateProduct, validateMovement, productIssues, environmentOf, summarize, EXPIRING_DAYS, READING_FRESH_MS };
