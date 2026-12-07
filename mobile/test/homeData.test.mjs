import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME_FILTERS, lightLabel, recentItems, sensorCard, sensorCards } from '../src/utils/homeData.js';

const live = {
  connection: 'connected', stale: false, controlReady: true,
  system: { mqtt: { connected: true, subscribed: true } },
  reading: { temperature: 28.46, humidity: 61, motion: true, ledGreen: true, ledRed: false, receivedAt: '2026-12-07T10:00:00Z' },
  ledState: { mode: 'auto', ledGreen: true, ledRed: false, receivedAt: '2026-12-07T10:00:00Z' },
};

test('filters pick the right sensor cards', () => {
  assert.deepEqual(sensorCards('all', live).map(card => card.kind), ['temperature', 'humidity', 'motion', 'light']);
  assert.deepEqual(sensorCards('env', live).map(card => card.kind), ['temperature', 'humidity']);
  assert.deepEqual(sensorCards('light', live).map(card => card.kind), ['light']);
  assert.deepEqual(sensorCards('security', live).map(card => card.kind), ['motion']);
  assert.deepEqual(sensorCards('unknown', live).map(card => card.kind), HOME_FILTERS[0].kinds);
});

test('cards show live values and say when data is stale or missing', () => {
  assert.equal(sensorCard('temperature', live).value, '28.5');
  assert.equal(sensorCard('temperature', live).status, 'Realtime');
  assert.equal(sensorCard('motion', live).value, 'Có người');
  assert.equal(sensorCard('light', live).value, 'Xanh');
  assert.equal(sensorCard('light', live).status, 'Tự động');
  assert.equal(sensorCard('humidity', { ...live, stale: true }).status, 'Dữ liệu cũ');
  // Dữ liệu cũ: không khẳng định có người hay không.
  assert.equal(sensorCard('motion', { ...live, stale: true }).value, 'Chưa rõ');
  assert.equal(sensorCard('temperature', { ...live, reading: null }).value, '--');
});

test('light label covers every combination', () => {
  assert.equal(lightLabel(null, null), 'Chưa rõ');
  assert.equal(lightLabel(true, true), 'Cả hai');
  assert.equal(lightLabel(false, true), 'Đỏ');
  assert.equal(lightLabel(false, false), 'Tắt');
});

test('recent items merge events and active alerts, newest first, limited', () => {
  const events = [{ id: 1, message: 'PIR phát hiện chuyển động', at: '2026-12-07T10:00:00Z' },
    { id: 2, message: 'Đã gửi lệnh bật LED đỏ', at: '2026-12-07T10:05:00Z' }];
  const alerts = [{ _id: 'x', message: 'Nhiệt độ cao', severity: 'critical', startedAt: '2026-12-07T10:02:00Z' }];
  const items = recentItems(events, alerts);
  assert.deepEqual(items.map(item => item.kind), ['light', 'alert', 'motion']);
  assert.equal(items[1].tone, 'red');
  assert.equal(recentItems(events, alerts, 2).length, 2);
  assert.deepEqual(recentItems([{ id: 3, message: 'x', at: 'bad' }]), []);
});
