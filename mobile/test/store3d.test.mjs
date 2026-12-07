import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createStoreScene, displayDigits, temperatureColor } from '../src/three/storeScene.js';

test('LED display shows fresh temperature/humidity and dashes when data is stale', () => {
  assert.deepEqual(displayDigits({ temperature: 27.44, humidity: 65.4, online: true }), { temp: ['2', '7', '4'], hum: ['6', '5'] });
  assert.deepEqual(displayDigits({ temperature: 8.06, humidity: 7, online: true }), { temp: [' ', '8', '1'], hum: [' ', '7'] });
  assert.deepEqual(displayDigits({ temperature: -3.2, humidity: 120, online: true }), { temp: ['-', '3', '2'], hum: ['9', '9'] });
  assert.deepEqual(displayDigits({ temperature: 27, humidity: 60, online: false }), { temp: ['-', '-', '-'], hum: ['-', '-'] }, 'stale data is not shown as current');
  assert.deepEqual(displayDigits({ temperature: null, humidity: undefined, online: true }), { temp: ['-', '-', '-'], hum: ['-', '-'] });
});

test('static parts are merged so the detailed store stays light to draw', () => {
  const store = createStoreScene();
  let meshes = 0;
  store.scene.traverse(o => { if (o.isMesh) meshes++; });
  assert.ok(meshes < 260, `expected merged scene, got ${meshes} meshes`);
  store.dispose();
});

test('thermometer colour goes blue → green → amber → red with temperature', () => {
  const hex = t => temperatureColor(t).getHex();
  assert.equal(hex(15), 0x3b82f6);
  assert.equal(hex(24), 0x22c55e);
  assert.equal(hex(40), 0xef4444);
  assert.equal(hex(null), 0x9ca3af, 'no reading is grey');
  const warm = temperatureColor(27);
  assert.ok(warm.r > temperatureColor(24).r && warm.b < temperatureColor(18).b);
});

test('tapping a bulb on screen picks that light; empty space picks nothing', () => {
  const store = createStoreScene();
  const width = 400, height = 300;
  store.resize(width, height);
  store.scene.updateMatrixWorld(true); store.camera.updateMatrixWorld(true);
  const screenOf = key => {
    const bulb = store.scene.children.find(o => o.userData.key === key && o.geometry?.parameters?.radius > 0);
    const p = bulb.getWorldPosition(new THREE.Vector3()).project(store.camera);
    return [(p.x + 1) / 2 * width, (1 - p.y) / 2 * height];
  };
  for (const key of ['ledGreen', 'ledRed']) assert.equal(store.pick(...screenOf(key), width, height), key);
  assert.equal(store.pick(5, 5, width, height), null);
  store.rotate(120, 0); store.camera.updateMatrixWorld(true);
  assert.equal(store.pick(...screenOf('ledRed'), width, height), 'ledRed', 'still works after rotating');
  store.dispose();
});

test('update() lights bulbs only when ESP32 data is fresh', () => {
  const store = createStoreScene();
  const bulb = key => store.scene.children.find(o => o.userData.key === key && o.geometry?.parameters?.radius > 0).material;
  store.update({ ledGreen: true, ledRed: false, online: true });
  assert.ok(bulb('ledGreen').emissiveIntensity > 0);
  assert.equal(bulb('ledRed').emissiveIntensity, 0);
  store.update({ online: false });
  assert.equal(bulb('ledGreen').emissiveIntensity, 0, 'stale data shows lights off');
  store.dispose();
});

test('web copy of the scene is in sync with the shared source', () => {
  const source = readFileSync(new URL('../src/three/storeScene.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const web = readFileSync(new URL('../../backend/src/web/store3d-scene.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(web.includes("from '/vendor/three.module.js';"));
  assert.equal(web.split('\n').slice(1).join('\n'), source.replace("from 'three';", "from '/vendor/three.module.js';"),
    'run `npm run sync:web3d` in mobile/');
});
