// TỰ SINH từ mobile/src/three/storeScene.js bằng `npm run sync:web3d` — đừng sửa trực tiếp.
// Mô hình cửa hàng 3D dùng chung cho app (expo-gl) và web (canvas).
// NGUỒN DUY NHẤT: sửa file này rồi chạy `npm run sync:web3d` (trong mobile/) để chép sang
// backend/src/web/store3d-scene.js. Không phụ thuộc DOM hay React Native — chỉ dùng three.
import * as THREE from '/vendor/three.module.js';

const COLORS = {
  floor: 0xe9e4dc, wall: 0xf6f3ee, trim: 0xd8d2c8, counter: 0x3b4250, top: 0xf2efe9,
  shelf: 0xcfc6b8, products: [0xf2a65a, 0x6cb4ee, 0xf28482, 0x84c69b, 0xc3a1e6, 0xf6d55c],
  board: 0x1d2633, esp: 0x2f3b4d, panel: 0x232a35, off: 0x6b7280, green: 0x22c55e, red: 0xef4444,
  pir: 0xf8fafc, zone: 0x60a5fa, glass: 0xffffff,
};

/** Màu nhiệt kế: xanh lạnh → xanh lá → cam → đỏ (≤20 … ≥35 °C). */
export function temperatureColor(celsius) {
  if (!Number.isFinite(celsius)) return new THREE.Color(0x9ca3af);
  const stops = [[18, 0x3b82f6], [24, 0x22c55e], [30, 0xf59e0b], [35, 0xef4444]];
  if (celsius <= stops[0][0]) return new THREE.Color(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    if (celsius <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      return new THREE.Color(c0).lerp(new THREE.Color(c1), (celsius - t0) / (t1 - t0));
    }
  }
  return new THREE.Color(stops.at(-1)[1]);
}

function box(w, h, d, color, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...opts }));
  mesh.castShadow = false; mesh.receiveShadow = false;
  return mesh;
}

/**
 * Tạo cảnh. Người gọi tự tạo renderer (WebGLRenderer trên canvas hoặc trên context expo-gl).
 * Trả về: scene, camera, update(state), rotate(dx, dy), zoom(factor), resize(w, h), pick(x, y, w, h), tick(ms), dispose().
 * state: { ledGreen, ledRed, motion, temperature, online }
 */
export function createStoreScene() {
  const scene = new THREE.Scene();
  scene.background = null;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const target = new THREE.Vector3(0.7, 1.2, -0.4);
  const view = { yaw: 0.6, pitch: 0.5, distance: 9.6 };

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9cbb8, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(4, 8, 6); scene.add(sun);

  // Sàn + tường sau và tường trái (bỏ tường trước/phải như mô hình sa bàn để nhìn vào trong).
  const floor = box(8, 0.2, 6, COLORS.floor); floor.position.y = -0.1; scene.add(floor);
  const back = box(8, 3.2, 0.15, COLORS.wall); back.position.set(0, 1.6, -3); scene.add(back);
  const left = box(0.15, 3.2, 6, COLORS.wall); left.position.set(-4, 1.6, 0); scene.add(left);
  const skirting = box(8, 0.12, 0.18, COLORS.trim); skirting.position.set(0, 0.06, -2.95); scene.add(skirting);

  // Kệ hàng dọc tường sau, mỗi tầng vài hộp sản phẩm.
  for (const x of [-2.4, 0.2]) {
    const frame = box(2.2, 2.2, 0.6, COLORS.shelf); frame.position.set(x, 1.1, -2.6); scene.add(frame);
    for (let level = 0; level < 3; level++) {
      for (let i = 0; i < 4; i++) {
        const item = box(0.36, 0.42, 0.34, COLORS.products[(level * 4 + i + (x > 0 ? 2 : 0)) % COLORS.products.length]);
        item.position.set(x - 0.75 + i * 0.5, 0.45 + level * 0.68, -2.25); scene.add(item);
      }
    }
  }
  // Quầy thu ngân.
  const counter = box(2.6, 1.0, 1.0, COLORS.counter); counter.position.set(1.6, 0.5, 0.9); scene.add(counter);
  const counterTop = box(2.75, 0.08, 1.12, COLORS.top); counterTop.position.set(1.6, 1.04, 0.9); scene.add(counterTop);
  const register = box(0.6, 0.35, 0.45, 0x111827); register.position.set(2.1, 1.25, 0.85); scene.add(register);
  // Cửa ra vào (khung) ở tường trái.
  const door = box(0.08, 2.2, 1.3, 0x9ca3af, { transparent: true, opacity: 0.35 }); door.position.set(-3.92, 1.1, 1.4); scene.add(door);

  // Bảng điện + ESP32 trên tường sau, bên phải kệ hàng.
  const panel = box(1.3, 0.95, 0.08, COLORS.panel); panel.position.set(2.05, 2.25, -2.9); scene.add(panel);
  const esp = box(0.85, 0.45, 0.06, COLORS.esp); esp.position.set(2.05, 2.25, -2.84); scene.add(esp);
  const chip = box(0.3, 0.22, 0.05, 0x9aa4b2, { metalness: 0.6 }); chip.position.set(1.85, 2.3, -2.8); scene.add(chip);
  const usb = box(0.12, 0.08, 0.05, 0xd1d5db); usb.position.set(2.05, 2.05, -2.8); scene.add(usb);

  // Hai bóng đèn treo trên quầy (bấm để bật/tắt).
  const lights = {};
  for (const [key, color, z] of [['ledGreen', COLORS.green, 0.55], ['ledRed', COLORS.red, 1.25]]) {
    const cord = box(0.03, 0.9, 0.03, 0x374151); cord.position.set(1.6, 2.75, z); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.25, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f2937, side: THREE.DoubleSide }));
    shade.position.set(1.6, 2.2, z); scene.add(shade);
    const material = new THREE.MeshStandardMaterial({ color: COLORS.off, emissive: color, emissiveIntensity: 0, roughness: 0.3 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), material);
    bulb.position.set(1.6, 2.0, z); bulb.userData.key = key; scene.add(bulb);
    const glow = new THREE.PointLight(color, 0, 4.5, 2); glow.position.set(1.6, 1.8, z); scene.add(glow);
    lights[key] = { bulb, material, glow, color };
  }

  // Cảm biến PIR trên trần góc trái + vùng quét hình nón.
  const pirBase = box(0.4, 0.08, 0.4, 0xe5e7eb); pirBase.position.set(-3.3, 3.05, -2.4); scene.add(pirBase);
  const pirDome = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: COLORS.pir, roughness: 0.2, emissive: COLORS.zone, emissiveIntensity: 0 }));
  pirDome.rotation.x = Math.PI; pirDome.position.set(-3.3, 3.0, -2.4); scene.add(pirDome);
  const zoneMaterial = new THREE.MeshBasicMaterial({ color: COLORS.zone, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
  // Vùng quét: hình nón có đỉnh tại cảm biến, đáy chạm sàn giữa cửa hàng.
  const pirAt = new THREE.Vector3(-3.3, 2.95, -2.4), floorAt = new THREE.Vector3(-0.6, 0.02, 0.4);
  const zoneLength = pirAt.distanceTo(floorAt);
  const zoneGeometry = new THREE.ConeGeometry(1.9, zoneLength, 32, 1, true);
  zoneGeometry.translate(0, -zoneLength / 2, 0); // đỉnh về gốc toạ độ, thân hướng xuống -y
  const zone = new THREE.Mesh(zoneGeometry, zoneMaterial);
  zone.position.copy(pirAt);
  zone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), floorAt.clone().sub(pirAt).normalize());
  scene.add(zone);

  // Nhiệt kế treo tường sau, cột thủy ngân đổi màu và chiều cao theo nhiệt độ.
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.4, 20), new THREE.MeshStandardMaterial({ color: COLORS.glass, transparent: true, opacity: 0.45 }));
  tube.position.set(3.3, 2.0, -2.85); scene.add(tube);
  const bulbBottom = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), new THREE.MeshStandardMaterial({ color: 0x9ca3af }));
  bulbBottom.position.set(3.3, 1.25, -2.85); scene.add(bulbBottom);
  const fillMaterial = new THREE.MeshStandardMaterial({ color: 0x9ca3af, emissive: 0x000000 });
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1, 16), fillMaterial);
  fill.position.set(3.3, 1.3, -2.85); scene.add(fill);
  const thermoBoard = box(0.5, 1.9, 0.05, 0xffffff); thermoBoard.position.set(3.3, 1.95, -2.93); scene.add(thermoBoard);

  let state = { ledGreen: false, ledRed: false, motion: false, temperature: null, online: false };
  let time = 0;

  function applyLights() {
    for (const key of ['ledGreen', 'ledRed']) {
      const on = state.online && state[key] === true, light = lights[key];
      light.material.color.set(on ? light.color : COLORS.off);
      light.material.emissiveIntensity = on ? 1.6 : 0;
      light.glow.intensity = on ? 6 : 0;
    }
    const color = temperatureColor(state.temperature);
    const t = Number.isFinite(state.temperature) ? Math.min(Math.max((state.temperature - 10) / 35, 0.05), 1) : 0.05;
    fill.scale.y = 1.3 * t; fill.position.y = 1.3 + (1.3 * t) / 2;
    fillMaterial.color.copy(color); fillMaterial.emissive.copy(color).multiplyScalar(0.35);
    bulbBottom.material.color.copy(color);
  }
  function placeCamera() {
    const { yaw, pitch, distance } = view;
    camera.position.set(target.x + distance * Math.cos(pitch) * Math.sin(yaw), target.y + distance * Math.sin(pitch), target.z + distance * Math.cos(pitch) * Math.cos(yaw));
    camera.lookAt(target);
  }
  placeCamera(); applyLights();

  const projected = new THREE.Vector3();
  return {
    scene, camera,
    update(next) { state = { ...state, ...next }; applyLights(); },
    /** Kéo ngang để xoay quanh, kéo dọc để nghiêng; dx, dy tính bằng pixel. */
    rotate(dx, dy) {
      view.yaw -= dx * 0.008;
      view.pitch = Math.min(Math.max(view.pitch + dy * 0.006, 0.12), 1.25);
      placeCamera();
    },
    zoom(factor) { view.distance = Math.min(Math.max(view.distance * factor, 7), 18); placeCamera(); },
    resize(width, height) { camera.aspect = width / Math.max(height, 1); camera.updateProjectionMatrix(); },
    /**
     * Trả 'ledGreen' | 'ledRed' cho bóng đèn gần điểm chạm (x, y) nhất trong khung width×height.
     * Chọn theo khoảng cách trên màn hình (không dùng vùng va chạm 3D) để hai bóng gần nhau không che nhau.
     */
    pick(x, y, width, height) {
      camera.updateMatrixWorld();
      const reach = Math.max(28, Math.min(width, height) * 0.09);
      let best = null, bestDistance = reach;
      for (const [key, { bulb }] of Object.entries(lights)) {
        bulb.getWorldPosition(projected).project(camera);
        if (projected.z > 1) continue; // phía sau camera
        const distance = Math.hypot((projected.x + 1) / 2 * width - x, (1 - projected.y) / 2 * height - y);
        if (distance < bestDistance) { best = key; bestDistance = distance; }
      }
      return best;
    },
    /** Hiệu ứng theo thời gian: PIR nhấp nháy khi có người. */
    tick(ms) {
      time += ms;
      const pulse = state.online && state.motion ? 0.5 + 0.5 * Math.sin(time / 160) : 0;
      zoneMaterial.opacity = state.online && state.motion ? 0.12 + 0.18 * pulse : 0.05;
      pirDome.material.emissiveIntensity = 1.2 * pulse;
    },
    dispose() {
      scene.traverse(object => {
        object.geometry?.dispose?.();
        if (Array.isArray(object.material)) object.material.forEach(m => m.dispose()); else object.material?.dispose?.();
      });
    },
  };
}
