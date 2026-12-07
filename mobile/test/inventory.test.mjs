import { test } from 'node:test';
import assert from 'node:assert/strict';
import { daysLeft, expiryText, inventoryNotices, productForm, productPayload, storageText, formatMoney } from '../src/utils/inventoryData.js';
import { setLanguage } from '../src/i18n.js';

const NOW = Date.parse('2026-12-08T12:00:00Z');

test('product form round-trips and parses numbers, empty limits and comma decimals', () => {
  const form = productForm({ name: 'Sữa tươi', sku: 'SUA-01', unit: 'hộp', price: 12000, quantity: 6, minQuantity: 2,
    expiryDate: '2026-12-20T00:00:00.000Z', storage: { tempMin: 2, tempMax: 8, humidityMax: null } });
  assert.equal(form.expiryDate, '2026-12-20'); assert.equal(form.humidityMax, '');
  assert.deepEqual(productPayload({ ...form, price: '12000,5' }), { name: 'Sữa tươi', sku: 'SUA-01', category: '', unit: 'hộp', price: 12000.5, minQuantity: 2,
    expiryDate: '2026-12-20', note: '', image: null, storage: { tempMin: 2, tempMax: 8, humidityMax: null }, quantity: 6 });
  assert.equal('quantity' in productPayload(form, { editing: true }), false, 'editing never sends stock');
  const blank = productForm();
  assert.equal(blank.unit, 'cái');
  assert.deepEqual(productPayload({ ...blank, name: ' Bánh ' }).storage, { tempMin: null, tempMax: null, humidityMax: null });
  for (const bad of [{ name: '' }, { quantity: '1.5' }, { price: 'abc' }, { expiryDate: '20/12/2026' }, { minQuantity: '-1' }]) {
    assert.throws(() => productPayload({ ...form, ...bad }), Error, JSON.stringify(bad));
  }
});

test('expiry, storage and money text', () => {
  assert.equal(daysLeft('2026-12-10T12:00:00Z', NOW), 2);
  assert.equal(expiryText('2026-12-05T12:00:00Z', NOW), 'Quá hạn 3 ngày');
  assert.equal(expiryText(null, NOW), 'Không có hạn dùng');
  assert.equal(storageText({ tempMin: 2, tempMax: 8, humidityMax: 70 }), '2–8 °C · ≤ 70 %');
  assert.equal(storageText({ tempMax: 30 }), '≤ 30 °C');
  assert.equal(storageText(null), 'Không yêu cầu');
  assert.match(formatMoney(1234567), /^1.234.567 đ$/);
});

test('bell notices list storage risk first and follow the language', () => {
  const summary = { risk: 2, low: 1, expiring: 0, atRisk: [{ name: 'Sữa' }, { name: 'Socola' }], environment: { temperature: 31, humidity: 60 } };
  const items = inventoryNotices(summary);
  assert.deepEqual(items.map(i => i.filter), ['risk', 'low']);
  assert.match(items[0].title, /31 °C, 60 %: 2 sản phẩm .*Sữa, Socola/);
  setLanguage('en');
  try { assert.match(inventoryNotices(summary)[1].title, /1 products low or out of stock/); } finally { setLanguage('vi'); }
  assert.deepEqual(inventoryNotices(null), []);
});
