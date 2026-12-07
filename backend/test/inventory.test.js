const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { createInventory, validateProduct, validateMovement, productIssues, environmentOf } = require('../src/services/inventoryService');
const { createApp } = require('../src/app');

const NOW = Date.parse('2026-12-08T12:00:00Z');
const DAY = 86400000;
const product = (extra = {}) => ({ _id: 'p1', name: 'Sữa tươi', unit: 'hộp', price: 10000, quantity: 10, minQuantity: 3, expiryDate: null,
  storage: { tempMin: 2, tempMax: 8, humidityMax: null }, ...extra });

/** Kho trong bộ nhớ có cùng hợp đồng với repository MongoDB. */
function memoryRepo() {
  const rows = new Map(), moves = []; let seq = 0;
  const id = () => (++seq).toString(16).padStart(24, '0');
  return {
    rows, moves,
    list: async () => [...rows.values()].sort((a, b) => a.name.localeCompare(b.name)),
    count: async () => rows.size,
    get: async key => (rows.has(key) ? { ...rows.get(key) } : null),
    create: async doc => { const row = { _id: id(), sku: null, category: '', unit: 'cái', price: 0, quantity: 0, minQuantity: 0, expiryDate: null,
      storage: { tempMin: null, tempMax: null, humidityMax: null }, note: '', ...doc }; rows.set(row._id, row); return { ...row }; },
    update: async (key, set) => { if (!rows.has(key)) return null; const row = { ...rows.get(key), ...set }; rows.set(key, row); return { ...row }; },
    remove: async key => rows.delete(key),
    adjust: async (key, delta) => { const row = rows.get(key); if (!row || row.quantity + delta < 0) return null; row.quantity += delta; return { ...row }; },
    record: async doc => { const row = { _id: id(), createdAt: new Date(NOW).toISOString(), ...doc }; moves.unshift(row); return row; },
    movements: async ({ productId, limit }) => moves.filter(m => !productId || String(m.productId) === productId).slice(0, limit),
  };
}

test('product validation trims text, rejects unknown keys, bad numbers and direct stock edits', () => {
  assert.deepEqual(validateProduct({ name: '  Bánh mì ', quantity: 5, storage: { tempMax: 30, humidityMax: 70 } }),
    { name: 'Bánh mì', quantity: 5, storage: { tempMax: 30, humidityMax: 70 } });
  for (const input of [null, [], {}, { name: '' }, { name: 'a'.repeat(81) }, { name: 'A', quantity: -1 }, { name: 'A', quantity: 1.5 },
    { name: 'A', price: -1 }, { name: 'A', expiryDate: 'hôm qua' }, { name: 'A', storage: { tempMin: 10, tempMax: 2 } },
    { name: 'A', storage: { humidityMax: 120 } }, { name: 'A', storage: { extra: 1 } }, { name: 'A', hacked: true }, { name: 'A', __proto__: { x: 1 }, x: 1 }]) {
    assert.throws(() => validateProduct(input), { status: 400 }, JSON.stringify(input));
  }
  assert.throws(() => validateProduct({ quantity: 4 }, { partial: true }), /phiếu nhập\/xuất/);
  assert.deepEqual(validateProduct({ minQuantity: 2 }, { partial: true }), { minQuantity: 2 });
  assert.deepEqual(validateMovement({ type: 'out', reason: 'sale', quantity: 2, note: ' khách lẻ ' }), { type: 'out', reason: 'sale', quantity: 2, note: 'khách lẻ' });
  for (const input of [{ type: 'in', reason: 'sale', quantity: 1 }, { type: 'out', reason: 'purchase', quantity: 1 }, { type: 'out', reason: 'sale', quantity: 0 },
    { type: 'x', reason: 'sale', quantity: 1 }, { type: 'in', reason: 'purchase', quantity: '3' }]) assert.throws(() => validateMovement(input), { status: 400 });
});

test('product image is a plain file name inside media/products', () => {
  assert.equal(validateProduct({ name: 'Sữa', image: 'sua-tuoi.jpg' }).image, 'sua-tuoi.jpg');
  assert.equal(validateProduct({ image: '' }, { partial: true }).image, null);
  for (const bad of ['../.env', 'a/b.jpg', 'Sua.JPG', 'sua.exe', 'x'.repeat(80) + '.jpg', 12]) {
    assert.throws(() => validateProduct({ name: 'Sữa', image: bad }), /Ảnh/, String(bad));
  }
});

test('issues combine stock level, expiry and the live DHT22 reading; stale readings are ignored', () => {
  const env = environmentOf({ temperature: 31, humidity: 80, receivedAt: new Date(NOW - 1000).toISOString() }, NOW);
  assert.deepEqual(productIssues(product(), env, NOW), ['tooHot']);
  assert.deepEqual(productIssues(product({ quantity: 3 }), null, NOW), ['low']);
  assert.deepEqual(productIssues(product({ quantity: 0 }), env, NOW), ['out']); // hết hàng thì không còn gì để hỏng
  assert.deepEqual(productIssues(product({ expiryDate: new Date(NOW + 3 * DAY) }), null, NOW), ['expiring']);
  assert.deepEqual(productIssues(product({ expiryDate: new Date(NOW - DAY), storage: { humidityMax: 70 } }), env, NOW), ['expired', 'tooHumid']);
  assert.deepEqual(productIssues(product({ storage: { tempMin: 35, tempMax: null } }), env, NOW), ['tooCold']);
  assert.equal(environmentOf({ temperature: 31, humidity: 80, receivedAt: new Date(NOW - 10 * 60000).toISOString() }, NOW), null);
  assert.equal(environmentOf({ temperature: null, humidity: null, receivedAt: new Date(NOW).toISOString() }, NOW), null);
});

test('stock movements are atomic, never negative, logged, and warn once when crossing the minimum', async () => {
  const repo = memoryRepo(), notes = []; let changes = 0;
  const inventory = createInventory({ repo, now: () => NOW, timers: false, notify: n => notes.push(n), onChange: () => changes++ });
  const milk = await inventory.create({ name: 'Sữa tươi', unit: 'hộp', quantity: 5, minQuantity: 2 }, 'admin');
  assert.equal(repo.moves.length, 1); assert.equal(repo.moves[0].note, 'Tồn đầu kỳ');
  await inventory.move(milk._id, { type: 'out', reason: 'sale', quantity: 2 }, 'admin');
  assert.equal(notes.length, 0);
  const { product: after } = await inventory.move(milk._id, { type: 'out', reason: 'sale', quantity: 1 }, 'admin');
  assert.equal(after.quantity, 2); assert.equal(notes.length, 1); assert.match(notes[0].body, /Sữa tươi còn 2 hộp/);
  await assert.rejects(inventory.move(milk._id, { type: 'out', reason: 'damaged', quantity: 3 }), { status: 409, code: 'INSUFFICIENT_STOCK' });
  assert.equal((await repo.get(milk._id)).quantity, 2);
  await inventory.move(milk._id, { type: 'in', reason: 'purchase', quantity: 10 }, 'admin');
  const history = await inventory.movements({ productId: milk._id });
  assert.deepEqual(history.map(m => [m.type, m.quantity, m.balance]), [['in', 10, 12], ['out', 1, 2], ['out', 2, 3], ['in', 5, 5]]);
  assert.equal(history[0].user, 'admin');
  assert.ok(changes >= 4);
  await assert.rejects(inventory.move('nope', { type: 'in', reason: 'purchase', quantity: 1 }), { status: 400 });
  await assert.rejects(inventory.move('f'.repeat(24), { type: 'in', reason: 'purchase', quantity: 1 }), { status: 404 });
});

test('storage risk notifies when products newly go out of range, with a cooldown; list filters and summary agree', async () => {
  const repo = memoryRepo(), notes = []; let clock = NOW;
  const inventory = createInventory({ repo, now: () => clock, timers: false, notify: n => notes.push(n) });
  await inventory.create({ name: 'Sữa tươi', quantity: 4, storage: { tempMax: 8 } });
  await inventory.create({ name: 'Socola', quantity: 9, storage: { tempMax: 28 } });
  await inventory.create({ name: 'Nước suối', quantity: 1, minQuantity: 5, expiryDate: new Date(NOW + 2 * DAY).toISOString() });
  const reading = temperature => ({ temperature, humidity: 60, motion: false, receivedAt: new Date(clock).toISOString() });
  await inventory.ingest(reading(31));
  assert.equal(notes.length, 1); assert.match(notes[0].body, /31°C.*2 sản phẩm/); assert.equal(notes[0].data.screen, 'Inventory');
  clock += 1000; assert.equal(inventory.ingest(reading(32)), undefined, 'throttled to one check per 30 s');
  clock += 31000; await inventory.ingest(reading(20)); clock += 31000; await inventory.ingest(reading(31));
  assert.equal(notes.length, 1, 'cooldown: no second push within 30 minutes');
  await inventory.ingest(reading(31), { retained: true });
  const all = await inventory.list();
  assert.deepEqual(all.data.map(p => p.name), ['Nước suối', 'Socola', 'Sữa tươi']);
  assert.deepEqual({ low: all.summary.low, expiring: all.summary.expiring, risk: all.summary.risk, units: all.summary.units }, { low: 1, expiring: 1, risk: 2, units: 14 });
  assert.deepEqual((await inventory.list({ filter: 'risk' })).data.map(p => p.name), ['Socola', 'Sữa tươi']);
  assert.deepEqual((await inventory.list({ filter: 'low', q: 'NƯỚC' })).data.map(p => p.name), ['Nước suối']);
  await assert.rejects(inventory.list({ filter: 'toString' }), { status: 400 });
  await inventory.checkExpiry(); await inventory.checkExpiry();
  assert.equal(notes.filter(n => n.title === 'Hàng sắp hết hạn').length, 1, 'expiry reminder once per product per day');
});

test('inventory API over HTTP with a real MongoDB: CRUD, duplicate SKU, guarded stock-out and movement log', { timeout: 120000 }, async t => {
  let MongoMemoryServer;
  try { ({ MongoMemoryServer } = require('mongodb-memory-server')); } catch { return t.skip('mongodb-memory-server not installed'); }
  let mongo;
  try { mongo = await MongoMemoryServer.create(); } catch { return t.skip('MongoDB binary unavailable'); }
  let server;
  try {
    await mongoose.connect(mongo.getUri('inventory_test'));
    await require('../src/models/Product').init();
    const inventory = createInventory({ timers: false, now: () => NOW, getLatest: async () => ({ temperature: 30, humidity: 50, receivedAt: new Date(NOW).toISOString() }) });
    server = createApp(undefined, undefined, undefined, undefined, { inventory, lanOnlyWrites: false }).listen(0, '127.0.0.1');
    await new Promise(r => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}/api/inventory`;
    const call = async (path, method = 'GET', body) => {
      const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
      return { status: res.status, body: await res.json() };
    };
    const created = await call('/products', 'POST', { name: 'Sữa tươi', sku: 'SUA-01', unit: 'hộp', price: 12000, quantity: 6, minQuantity: 2, storage: { tempMin: 2, tempMax: 8 } });
    assert.equal(created.status, 200); const id = created.body.data._id;
    assert.equal((await call('/products', 'POST', { name: 'Trùng mã', sku: 'SUA-01' })).status, 409);
    assert.equal((await call('/products', 'POST', { name: 'Không mã' })).status, 200);
    assert.equal((await call('/products', 'POST', { name: 'Không mã 2', sku: '' })).status, 200, 'many products without SKU are allowed');
    assert.equal((await call(`/products/${id}`, 'PATCH', { quantity: 100 })).status, 400);
    assert.equal((await call(`/products/${id}`, 'PATCH', { storage: { tempMax: 35 } })).body.data.storage.tempMin, 2, 'partial storage update keeps other limits');
    assert.equal((await call(`/products/${id}`, 'PATCH', { storage: { tempMax: 1 } })).status, 400, 'new max below the stored min is rejected');
    const risky = await call('/products?filter=risk');
    assert.deepEqual(risky.body.data.map(p => p.name), []);
    assert.equal((await call(`/products/${id}/movements`, 'POST', { type: 'out', reason: 'sale', quantity: 7 })).status, 409);
    const out = await call(`/products/${id}/movements`, 'POST', { type: 'out', reason: 'sale', quantity: 5 });
    assert.equal(out.body.data.product.quantity, 1);
    const [a, b] = await Promise.all([1, 2].map(() => call(`/products/${id}/movements`, 'POST', { type: 'out', reason: 'sale', quantity: 1 })));
    assert.deepEqual([a.status, b.status].sort(), [200, 409], 'concurrent stock-outs cannot overdraw');
    const log = await call(`/movements?productId=${id}`);
    assert.deepEqual(log.body.data.map(m => m.balance), [0, 1, 6]);
    const summary = await call('/summary');
    assert.equal(summary.body.data.total, 3); assert.equal(summary.body.data.low, 3);
    assert.equal((await call(`/products/${id}`, 'DELETE')).status, 200);
    assert.equal((await call(`/products/${id}`)).status, 404);
    assert.equal((await call('/movements')).body.data.length, 3, 'history survives deleting the product');
  } finally {
    if (server) await new Promise(r => server.close(r));
    await mongoose.disconnect(); await mongo.stop();
  }
});
