// TỰ SINH từ mobile/src/three/storeScene.js bằng `npm run sync:web3d` — đừng sửa trực tiếp.
// Mô hình cửa hàng 3D dùng chung cho app (expo-gl) và web (canvas).
// NGUỒN DUY NHẤT: sửa file này rồi chạy `npm run sync:web3d` (trong mobile/) để chép sang
// backend/src/web/store3d-scene.js. Không phụ thuộc DOM hay React Native — chỉ dùng three (không dùng addons).
import * as THREE from '/vendor/three.module.js';

const C = {
  wall: 0xf4efe7, wallBand: 0x2f5d50, trim: 0xd9d1c4, floorA: 0xe8e0d4, floorB: 0xdcd2c3, grout: 0xc9bfae,
  wood: 0xb98a5e, woodDark: 0x7a5636, metal: 0xb8bec7, metalDark: 0x4b5563, black: 0x1f2328,
  counter: 0x2f3a48, counterTop: 0xf3efe8, glass: 0xdfeefa, green: 0x22c55e, red: 0xef4444, off: 0x6b7280,
  zone: 0x60a5fa, leaf: 0x3f8f5a, leafLight: 0x5fb37a, pot: 0xc8734a, skin: 0xe8b48f, shirt: 0x3b82f6, pants: 0x334155,
  products: [0xf2a65a, 0x6cb4ee, 0xf28482, 0x84c69b, 0xc3a1e6, 0xf6d55c, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0x8ecae6],
};

/** Màu nhiệt kế: xanh lạnh → xanh lá → cam → đỏ (≤18 … ≥35 °C). */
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

// ---------- tiện ích dựng hình ----------
const mats = new Map();
function mat(color, opts = {}) {
  const key = JSON.stringify([color, opts]);
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts }));
  return mats.get(key);
}
function mesh(geometry, material, parent, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m); return m;
}
const box = (parent, w, h, d, color, x, y, z, opts) => mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts), parent, x, y, z);
const cyl = (parent, rt, rb, h, color, x, y, z, opts, seg = 18) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, opts), parent, x, y, z);

/** Ô gạch sàn: texture sinh bằng mã (DataTexture) để chạy được cả trên expo-gl không có canvas 2D. */
function tileTexture() {
  const n = 64, data = new Uint8Array(n * n * 4);
  const a = new THREE.Color(C.floorA), b = new THREE.Color(C.floorB), g = new THREE.Color(C.grout);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const grout = x % 32 < 1 || y % 32 < 1;
    const c = grout ? g : ((x >> 5) + (y >> 5)) % 2 ? a : b;
    const noise = grout ? 0 : (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1) * 6;
    const i = (y * n + x) * 4;
    data[i] = c.r * 255 + noise; data[i + 1] = c.g * 255 + noise; data[i + 2] = c.b * 255 + noise; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 4.5);
  tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}
/** Breadboard: lưới lỗ nhỏ. */
function breadboardTexture() {
  const w = 64, h = 24, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const hole = x % 3 === 1 && y % 3 === 1 && y !== 10 && y !== 13;
    const rail = y === 1 || y === h - 2;
    const v = hole ? 90 : 245, i = (y * w + x) * 4;
    data[i] = rail && !hole ? 230 : v; data[i + 1] = v; data[i + 2] = rail && !hole ? 235 : v; data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}
function wire(parent, points, color) {
  const path = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
  return mesh(new THREE.TubeGeometry(path, 24 * (points.length - 1), 0.018, 6, false), mat(color, { roughness: 0.5 }), parent, 0, 0, 0, false);
}

// ---------- các khu vực của cửa hàng ----------
function buildRoom(scene) {
  const floor = mesh(new THREE.BoxGeometry(9, 0.2, 7), new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.55 }), scene, 0.5, -0.1, 0.5);
  floor.castShadow = false;
  // Tường sau + tường trái, có dải sơn xanh và nẹp chân tường.
  box(scene, 9, 3.4, 0.15, C.wall, 0.5, 1.7, -3);
  box(scene, 0.15, 3.4, 7, C.wall, -4, 1.7, 0.5);
  box(scene, 9, 0.5, 0.02, C.wallBand, 0.5, 1.0, -2.92);
  box(scene, 0.02, 0.5, 7, C.wallBand, -3.92, 1.0, 0.5);
  box(scene, 9, 0.14, 0.05, C.trim, 0.5, 0.07, -2.9);
  box(scene, 0.05, 0.14, 7, C.trim, -3.9, 0.07, 0.5);
  box(scene, 9, 0.08, 0.06, C.trim, 0.5, 3.36, -2.9);
  // Cửa sổ trên tường sau (khung gỗ, kính, song chia ô).
  box(scene, 1.7, 1.05, 0.08, C.woodDark, -0.95, 2.55, -2.92);
  box(scene, 1.5, 0.85, 0.04, C.glass, -0.95, 2.55, -2.88, { transparent: true, opacity: 0.45, roughness: 0.1, emissive: 0xbfe0ff, emissiveIntensity: 0.35 });
  box(scene, 0.05, 0.85, 0.06, C.woodDark, -0.95, 2.55, -2.86);
  box(scene, 1.5, 0.05, 0.06, C.woodDark, -0.95, 2.55, -2.86);
  box(scene, 1.8, 0.06, 0.18, C.woodDark, -0.95, 2.0, -2.86);
  // Cửa kính ra vào trên tường trái + tay nắm + thảm chùi chân.
  box(scene, 0.1, 2.35, 1.5, C.metalDark, -3.95, 1.18, 2.4);
  box(scene, 0.04, 2.15, 1.3, C.glass, -3.92, 1.15, 2.4, { transparent: true, opacity: 0.35, roughness: 0.05 });
  box(scene, 0.06, 0.5, 0.05, C.metal, -3.86, 1.1, 1.9, { metalness: 0.8, roughness: 0.3 });
  box(scene, 1.0, 0.02, 1.4, 0x5b4636, -3.3, 0.01, 2.4);
  // Tranh/poster khuyến mãi.
  box(scene, 1.0, 0.7, 0.03, 0xffffff, -2.4, 2.55, -2.9);
  box(scene, 0.86, 0.56, 0.02, 0xf28482, -2.4, 2.55, -2.88);
  box(scene, 0.5, 0.12, 0.01, 0xfff3e0, -2.4, 2.62, -2.87);
  box(scene, 0.03, 0.9, 0.7, 0xffffff, -3.9, 2.5, -0.9);
  box(scene, 0.02, 0.76, 0.56, 0x6cb4ee, -3.88, 2.5, -0.9);
  // Biển hiệu đèn trên tường sau (các thanh phát sáng).
  box(scene, 1.9, 0.4, 0.08, C.black, 1.85, 3.0, -2.9);
  [0xf472b6, 0x60a5fa, 0xfbbf24, 0x34d399].forEach((color, i) => box(scene, 0.36, 0.14, 0.03, color, 1.22 + i * 0.42, 3.0, -2.85, { emissive: color, emissiveIntensity: 0.9 }));
}

function buildShelves(scene) {
  // Kệ gondola: trụ, mặt kệ, dải nhãn giá; hàng hoá dùng InstancedMesh cho nhẹ.
  const items = { box: [], bottle: [], can: [], jar: [] };
  for (const x of [-2.55, -0.25]) {
    for (const dx of [-1.05, 1.05]) box(scene, 0.06, 2.3, 0.62, C.metalDark, x + dx, 1.15, -2.6);
    box(scene, 2.16, 2.3, 0.03, 0xe5e7eb, x, 1.15, -2.9);
    for (let level = 0; level < 4; level++) {
      const y = 0.18 + level * 0.6;
      box(scene, 2.1, 0.04, 0.6, C.metal, x, y, -2.6, { metalness: 0.4, roughness: 0.45 });
      box(scene, 2.1, 0.06, 0.02, 0xffffff, x, y - 0.03, -2.29);
      for (let p = 0; p < 6; p++) box(scene, 0.12, 0.04, 0.005, [0xfde047, 0xf87171][(p + level) % 2], x - 0.85 + p * 0.34, y - 0.03, -2.278);
      const kind = ['box', 'bottle', 'can', 'jar'][(level + (x > -1 ? 2 : 0)) % 4];
      const count = kind === 'box' ? 6 : kind === 'can' ? 9 : 8;
      for (let i = 0; i < count; i++) {
        for (let depth = 0; depth < 2; depth++) items[kind].push([x - 0.92 + i * (1.84 / (count - 1)), y + 0.02, -2.44 - depth * 0.25, (i + level * 3 + depth) % C.products.length]);
      }
    }
  }
  const shapes = {
    box: [new THREE.BoxGeometry(0.26, 0.42, 0.18), 0.21],
    bottle: [new THREE.CylinderGeometry(0.06, 0.08, 0.44, 12), 0.22],
    can: [new THREE.CylinderGeometry(0.075, 0.075, 0.2, 14), 0.1],
    jar: [new THREE.CylinderGeometry(0.09, 0.09, 0.26, 14), 0.13],
  };
  for (const [kind, list] of Object.entries(items)) {
    const [geometry, half] = shapes[kind];
    const inst = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ roughness: kind === 'can' ? 0.35 : 0.6, metalness: kind === 'can' ? 0.5 : 0 }), list.length);
    const m = new THREE.Matrix4();
    list.forEach(([x, y, z, ci], i) => { m.makeTranslation(x, y + half, z); inst.setMatrixAt(i, m); inst.setColorAt(i, new THREE.Color(C.products[ci])); });
    inst.castShadow = true; scene.add(inst);
    if (kind === 'bottle') { // nắp chai
      const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), mat(0xffffff), list.length);
      list.forEach(([x, y, z], i) => { m.makeTranslation(x, y + 0.47, z); caps.setMatrixAt(i, m); });
      scene.add(caps);
    }
  }
}

function buildFridge(scene) {
  // Tủ mát đồ uống ở tường trái: thân, cửa kính, kệ bên trong với chai, đèn trong tủ.
  const x = -3.55, z = -0.9;
  box(scene, 0.75, 2.3, 1.2, 0xf8fafc, x, 1.15, z);
  box(scene, 0.03, 2.0, 1.05, 0x0f172a, x + 0.36, 1.2, z, { roughness: 0.3 });
  for (let level = 0; level < 4; level++) {
    const y = 0.45 + level * 0.48;
    box(scene, 0.6, 0.03, 1.0, C.metal, x + 0.02, y, z);
    for (let i = 0; i < 7; i++) cyl(scene, 0.045, 0.055, 0.34, C.products[(i + level * 2) % C.products.length], x + 0.12, y + 0.19, z - 0.42 + i * 0.14, { roughness: 0.3 }, 10);
  }
  box(scene, 0.03, 2.0, 1.05, C.glass, x + 0.4, 1.2, z, { transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2 });
  box(scene, 0.04, 0.6, 0.04, C.metal, x + 0.43, 1.3, z + 0.45, { metalness: 0.8, roughness: 0.25 });
  box(scene, 0.02, 0.05, 1.0, 0xffffff, x + 0.3, 2.22, z, { emissive: 0xdbeafe, emissiveIntensity: 1.5 });
  box(scene, 0.06, 0.25, 1.1, 0x2563eb, x + 0.37, 2.42, z, { emissive: 0x1d4ed8, emissiveIntensity: 0.4 });
}

function buildCounter(scene) {
  const cx = 1.6, cz = 0.9;
  box(scene, 2.6, 1.0, 1.0, C.counter, cx, 0.5, cz);
  box(scene, 2.8, 0.08, 1.15, C.counterTop, cx, 1.04, cz, { roughness: 0.35 });
  for (let i = 0; i < 5; i++) box(scene, 0.04, 0.8, 0.01, 0x3d4a5c, cx - 1.0 + i * 0.5, 0.5, cz + 0.505);
  box(scene, 2.6, 0.08, 0.02, 0xd4a373, cx, 0.92, cz + 0.51);
  // Máy tính tiền: đế, ngăn kéo, màn hình nghiêng, bàn phím.
  box(scene, 0.62, 0.14, 0.5, C.black, cx + 0.6, 1.15, cz - 0.05);
  box(scene, 0.58, 0.03, 0.04, 0x9ca3af, cx + 0.6, 1.1, cz + 0.21);
  const screen = box(scene, 0.48, 0.32, 0.03, C.black, cx + 0.6, 1.42, cz - 0.18);
  screen.rotation.x = -0.25;
  const display = box(scene, 0.42, 0.26, 0.005, 0x38bdf8, cx + 0.6, 1.42, cz - 0.16, { emissive: 0x0ea5e9, emissiveIntensity: 0.8 });
  display.rotation.x = -0.25;
  box(scene, 0.05, 0.22, 0.05, C.metalDark, cx + 0.6, 1.27, cz - 0.2);
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.015, 0.05), mat(0xe5e7eb), 12);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 12; i++) { m.makeTranslation(cx + 0.47 + (i % 4) * 0.08, 1.23, cz + (Math.floor(i / 4)) * 0.07 - 0.02); keys.setMatrixAt(i, m); }
  scene.add(keys);
  // Máy quẹt thẻ, hộp giấy, chậu cây nhỏ, ghế đẩu sau quầy.
  box(scene, 0.12, 0.2, 0.08, 0x111827, cx - 0.1, 1.18, cz + 0.2);
  box(scene, 0.09, 0.07, 0.005, 0x22d3ee, cx - 0.1, 1.23, cz + 0.243, { emissive: 0x06b6d4, emissiveIntensity: 0.7 });
  box(scene, 0.3, 0.12, 0.2, 0xfef3c7, cx - 0.6, 1.14, cz + 0.15);
  cyl(scene, 0.09, 0.07, 0.15, C.pot, cx - 1.05, 1.15, cz - 0.2);
  mesh(new THREE.SphereGeometry(0.14, 12, 10), mat(C.leafLight), scene, cx - 1.05, 1.32, cz - 0.2);
  cyl(scene, 0.2, 0.2, 0.05, C.woodDark, cx + 0.2, 0.75, cz - 0.95);
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) cyl(scene, 0.02, 0.02, 0.73, C.metalDark, cx + 0.2 + dx, 0.37, cz - 0.95 + dz, {}, 8);
  // Chồng giỏ mua hàng gần cửa.
  for (let i = 0; i < 4; i++) {
    box(scene, 0.55, 0.06, 0.38, 0xdc2626, -2.9, 0.08 + i * 0.07, 1.4);
    box(scene, 0.5, 0.2, 0.02, 0xef4444, -2.9, 0.18 + i * 0.07, 1.22, { transparent: true, opacity: 0.85 });
  }
  box(scene, 0.04, 0.25, 0.04, C.black, -2.9, 0.5, 1.4);
}

function buildPlant(scene, x, z) {
  cyl(scene, 0.32, 0.24, 0.55, C.pot, x, 0.27, z);
  cyl(scene, 0.3, 0.3, 0.04, 0x4a3426, x, 0.53, z);
  const leaves = [[0, 0.95, 0, 0.42], [0.22, 1.25, 0.1, 0.3], [-0.2, 1.3, -0.08, 0.32], [0.05, 1.55, 0.05, 0.26], [-0.1, 1.15, 0.22, 0.25]];
  leaves.forEach(([dx, y, dz, r], i) => mesh(new THREE.SphereGeometry(r, 12, 10), mat(i % 2 ? C.leafLight : C.leaf, { roughness: 0.9 }), scene, x + dx, y, z + dz));
  cyl(scene, 0.04, 0.05, 0.5, C.woodDark, x, 0.75, z, {}, 8);
}

/** Đồng hồ treo tường: kim chạy theo giờ thật. */
function buildClock(scene) {
  const face = cyl(scene, 0.32, 0.32, 0.05, 0xffffff, 0.3, 3.0, -2.9, {}, 32);
  face.rotation.x = Math.PI / 2;
  const rim = mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 32), mat(C.black), scene, 0.3, 3.0, -2.87);
  rim.castShadow = false;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    box(scene, 0.02, i % 3 ? 0.04 : 0.08, 0.01, C.black, 0.3 + Math.sin(a) * 0.25, 3.0 + Math.cos(a) * 0.25, -2.86).rotation.z = -a;
  }
  const hand = (length, width, color) => {
    const pivot = new THREE.Group(); pivot.position.set(0.3, 3.0, -2.85); scene.add(pivot);
    const h = new THREE.Mesh(new THREE.BoxGeometry(width, length, 0.008), mat(color)); h.position.y = length / 2; pivot.add(h);
    return pivot;
  };
  return { hour: hand(0.15, 0.025, C.black), minute: hand(0.22, 0.018, C.black), second: hand(0.25, 0.008, 0xdc2626) };
}

/** Người khách đơn giản xuất hiện và bước đi khi PIR phát hiện chuyển động. */
function buildCustomer(scene) {
  const person = new THREE.Group();
  const limb = (w, h, d, color, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color)); m.position.set(x, y, 0); m.castShadow = true; return m; };
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  legL.position.set(-0.1, 0.8, 0); legR.position.set(0.1, 0.8, 0); armL.position.set(-0.27, 1.42, 0); armR.position.set(0.27, 1.42, 0);
  legL.add(limb(0.15, 0.8, 0.17, C.pants, 0, -0.4)); legR.add(limb(0.15, 0.8, 0.17, C.pants, 0, -0.4));
  armL.add(limb(0.11, 0.6, 0.12, C.shirt, 0, -0.3)); armR.add(limb(0.11, 0.6, 0.12, C.shirt, 0, -0.3));
  person.add(legL, legR, armL, armR, limb(0.44, 0.65, 0.24, C.shirt, 0, 1.15));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), mat(C.skin)); head.position.y = 1.65; head.castShadow = true; person.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3b2a20)); hair.position.y = 1.67; person.add(hair);
  person.scale.setScalar(0.95); person.visible = false; scene.add(person);
  return { person, legL, legR, armL, armR };
}

/**
 * Tạo cảnh. Người gọi tự tạo renderer (WebGLRenderer trên canvas hoặc trên context expo-gl).
 * Nếu bật renderer.shadowMap.enabled thì có đổ bóng (web bật, app tắt cho nhẹ).
 * Trả về: scene, camera, update(state), rotate(dx, dy), zoom(factor), resize(w, h), pick(x, y, w, h), tick(ms), dispose().
 * state: { ledGreen, ledRed, motion, temperature, online }
 */
export function createStoreScene() {
  const scene = new THREE.Scene();
  scene.background = null;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const target = new THREE.Vector3(0.4, 1.2, -0.2);
  const view = { yaw: 0.6, pitch: 0.5, distance: 11 };

  // Ánh sáng: trời + nắng qua cửa sổ (có bóng) + ánh sáng ấm trong phòng.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdb89f, 1.25));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
  sun.position.set(5, 9, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 25 });
  sun.shadow.bias = -0.0008; scene.add(sun);
  const roomLight = new THREE.PointLight(0xffe7c2, 6, 9, 2); roomLight.position.set(-1, 3.1, 0); scene.add(roomLight);

  buildRoom(scene); buildShelves(scene); buildFridge(scene); buildCounter(scene);
  buildPlant(scene, 3.6, -2.4); buildPlant(scene, -3.4, 0.55);
  const clock = buildClock(scene);
  const customer = buildCustomer(scene);

  // Hộp điện trên tường sau: breadboard, ESP32 (chip, ăng-ten, cổng USB, đèn nguồn), DHT22.
  const px = 2.15, pz = -2.9;
  box(scene, 1.45, 1.05, 0.1, 0xe5e7eb, px, 2.2, pz);
  box(scene, 1.35, 0.95, 0.02, 0xcbd5e1, px, 2.2, pz + 0.06);
  mesh(new THREE.BoxGeometry(1.05, 0.38, 0.03), new THREE.MeshStandardMaterial({ map: breadboardTexture(), roughness: 0.8 }), scene, px, 2.05, pz + 0.085);
  box(scene, 0.42, 0.2, 0.04, 0x111827, px - 0.15, 2.32, pz + 0.11);
  box(scene, 0.16, 0.12, 0.02, 0x9aa4b2, px - 0.2, 2.33, pz + 0.14, { metalness: 0.7, roughness: 0.3 });
  box(scene, 0.1, 0.08, 0.015, 0x1e3a8a, px - 0.02, 2.33, pz + 0.135);
  box(scene, 0.06, 0.05, 0.03, 0xd1d5db, px - 0.38, 2.32, pz + 0.12, { metalness: 0.8 });
  const powerLed = box(scene, 0.025, 0.025, 0.01, 0xef4444, px + 0.02, 2.4, pz + 0.135, { emissive: 0xef4444, emissiveIntensity: 1.5 });
  for (let i = 0; i < 8; i++) box(scene, 0.012, 0.02, 0.015, 0xfacc15, px - 0.33 + i * 0.05, 2.21, pz + 0.12);
  box(scene, 0.06, 0.06, 0.04, 0x1f2937, px + 0.4, 2.22, pz + 0.11);
  // DHT22 (hộp trắng có rãnh) cạnh nhiệt kế.
  box(scene, 0.16, 0.24, 0.07, 0xf8fafc, 3.2, 1.6, -2.86);
  for (let i = 0; i < 5; i++) box(scene, 0.12, 0.012, 0.01, 0x94a3b8, 3.2, 1.52 + i * 0.04, -2.82);

  // Hai bóng đèn treo trên quầy (bấm để bật/tắt) + chao đèn, quầng sáng.
  const lights = {};
  for (const [key, color, z] of [['ledGreen', C.green, 0.55], ['ledRed', C.red, 1.25]]) {
    cyl(scene, 0.012, 0.012, 1.1, C.black, 1.6, 2.85, z, {}, 6);
    const shade = mesh(new THREE.ConeGeometry(0.3, 0.26, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x1f2937, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.4 }), scene, 1.6, 2.2, z);
    shade.castShadow = false;
    mesh(new THREE.TorusGeometry(0.3, 0.015, 6, 28), mat(0xd4a373, { metalness: 0.6, roughness: 0.3 }), scene, 1.6, 2.07, z, false).rotation.x = Math.PI / 2;
    const material = new THREE.MeshStandardMaterial({ color: C.off, emissive: color, emissiveIntensity: 0, roughness: 0.25 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 28, 20), material);
    bulb.position.set(1.6, 2.0, z); bulb.userData.key = key; scene.add(bulb);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.copy(bulb.position); scene.add(halo);
    const glow = new THREE.PointLight(color, 0, 5.5, 2); glow.position.set(1.6, 1.75, z); scene.add(glow);
    lights[key] = { bulb, material, glow, halo, color };
  }

  // Cảm biến PIR trên trần: giá đỡ, mắt vòm, vùng quét hình nón và vòng sáng trên sàn.
  const pirAt = new THREE.Vector3(-3.3, 2.95, -2.4), floorAt = new THREE.Vector3(-0.8, 0.02, 0.6);
  box(scene, 0.06, 0.3, 0.06, 0xe5e7eb, -3.3, 3.2, -2.4);
  box(scene, 0.34, 0.22, 0.26, 0xf8fafc, -3.3, 3.05, -2.4);
  const pirDome = mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, transparent: true, opacity: 0.9, emissive: C.zone, emissiveIntensity: 0 }), scene, -3.3, 2.94, -2.4);
  pirDome.rotation.x = Math.PI;
  const zoneMaterial = new THREE.MeshBasicMaterial({ color: C.zone, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const zoneLength = pirAt.distanceTo(floorAt);
  const zoneGeometry = new THREE.ConeGeometry(1.9, zoneLength, 40, 1, true);
  zoneGeometry.translate(0, -zoneLength / 2, 0);
  const zone = new THREE.Mesh(zoneGeometry, zoneMaterial);
  zone.position.copy(pirAt);
  zone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), floorAt.clone().sub(pirAt).normalize());
  scene.add(zone);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: C.zone, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 1.6, 48), ringMaterial);
  ring.rotation.x = -Math.PI / 2; ring.position.set(floorAt.x, 0.03, floorAt.z); scene.add(ring);

  // Nhiệt kế: bảng có vạch chia, ống kính, cột thủy ngân, bầu.
  const tx = 3.55, tz = -2.85;
  box(scene, 0.5, 1.9, 0.05, 0xffffff, tx, 1.95, tz - 0.08);
  for (let i = 0; i <= 14; i++) box(scene, i % 5 ? 0.06 : 0.12, 0.012, 0.01, 0x334155, tx - 0.14, 1.35 + i * 0.09, tz - 0.04);
  mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.4, 20), new THREE.MeshStandardMaterial({ color: C.glass, transparent: true, opacity: 0.4, roughness: 0.05 }), scene, tx, 2.0, tz, false);
  const bulbBottom = mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.3 }), scene, tx, 1.25, tz);
  const fillMaterial = new THREE.MeshStandardMaterial({ color: 0x9ca3af, emissive: 0x000000, roughness: 0.3 });
  const fill = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 16), fillMaterial, scene, tx, 1.3, tz, false);

  // Dây điện từ hộp điện tới đèn, PIR và DHT22 (chạy dọc tường/trần).
  // Máng dây trên trần + các dây đi thẳng, gấp góc vuông sát tường/trần.
  box(scene, 0.12, 0.05, 3.9, C.trim, 1.6, 3.37, -0.9);
  wire(scene, [[px - 0.35, 2.72, pz + 0.12], [px - 0.35, 3.33, pz + 0.12], [1.56, 3.33, pz + 0.12], [1.56, 3.33, 0.55], [1.56, 3.4, 0.55]], C.green);
  wire(scene, [[px - 0.25, 2.72, pz + 0.12], [px - 0.25, 3.31, pz + 0.12], [1.64, 3.31, pz + 0.12], [1.64, 3.31, 1.25], [1.64, 3.4, 1.25]], C.red);
  wire(scene, [[px - 0.55, 2.72, pz + 0.12], [px - 0.55, 3.29, pz + 0.12], [-3.3, 3.29, pz + 0.12], [-3.3, 3.29, -2.4]], 0xf59e0b);
  wire(scene, [[px + 0.55, 2.0, pz + 0.12], [3.2, 2.0, pz + 0.12], [3.2, 1.72, pz + 0.12]], 0x2563eb);

  let state = { ledGreen: false, ledRed: false, motion: false, temperature: null, online: false };
  let time = 0, walk = 0, presence = 0;

  function applyState() {
    for (const key of ['ledGreen', 'ledRed']) {
      const on = state.online && state[key] === true, light = lights[key];
      light.material.color.set(on ? light.color : C.off);
      light.material.emissiveIntensity = on ? 1.8 : 0;
      light.glow.intensity = on ? 9 : 0;
      light.halo.material.opacity = on ? 0.22 : 0;
    }
    powerLed.material.emissiveIntensity = state.online ? 1.5 : 0.1;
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
  placeCamera(); applyState();

  const projected = new THREE.Vector3();
  return {
    scene, camera,
    update(next) { state = { ...state, ...next }; applyState(); },
    /** Kéo ngang để xoay quanh, kéo dọc để nghiêng; dx, dy tính bằng pixel. */
    rotate(dx, dy) {
      view.yaw -= dx * 0.008;
      view.pitch = Math.min(Math.max(view.pitch + dy * 0.006, 0.12), 1.25);
      placeCamera();
    },
    zoom(factor) { view.distance = Math.min(Math.max(view.distance * factor, 6), 18); placeCamera(); },
    resize(width, height) { camera.aspect = width / Math.max(height, 1); camera.updateProjectionMatrix(); },
    /**
     * Trả 'ledGreen' | 'ledRed' cho bóng đèn gần điểm chạm (x, y) nhất trong khung width×height.
     * Chọn theo khoảng cách trên màn hình để hai bóng gần nhau không che nhau.
     */
    pick(x, y, width, height) {
      camera.updateMatrixWorld();
      const reach = Math.max(28, Math.min(width, height) * 0.09);
      let best = null, bestDistance = reach;
      for (const [key, { bulb }] of Object.entries(lights)) {
        bulb.getWorldPosition(projected).project(camera);
        if (projected.z > 1) continue;
        const distance = Math.hypot((projected.x + 1) / 2 * width - x, (1 - projected.y) / 2 * height - y);
        if (distance < bestDistance) { best = key; bestDistance = distance; }
      }
      return best;
    },
    /** Hiệu ứng theo thời gian: PIR nhấp nháy, khách bước đi khi có người, đồng hồ chạy giờ thật. */
    tick(ms) {
      time += ms;
      const moving = state.online && state.motion;
      const pulse = moving ? 0.5 + 0.5 * Math.sin(time / 160) : 0;
      zoneMaterial.opacity = moving ? 0.1 + 0.16 * pulse : 0.04;
      ringMaterial.opacity = moving ? 0.15 + 0.25 * pulse : 0;
      ring.scale.setScalar(moving ? 0.9 + 0.2 * pulse : 1);
      pirDome.material.emissiveIntensity = 1.2 * pulse;
      // Khách hiện dần khi có chuyển động, đi qua lại trong vùng quét.
      presence += ((moving ? 1 : 0) - presence) * Math.min(ms / 400, 1);
      customer.person.visible = presence > 0.02;
      if (customer.person.visible) {
        walk += ms / 1000;
        const s = Math.sin(walk * 0.6), path = -0.6 + s * 1.3;
        customer.person.position.set(path, 0, 0.9 + Math.cos(walk * 0.6) * 0.5);
        customer.person.rotation.y = Math.cos(walk * 0.6) > 0 ? Math.PI / 2 : -Math.PI / 2;
        const swing = Math.sin(walk * 7) * 0.5;
        customer.legL.rotation.x = swing; customer.legR.rotation.x = -swing;
        customer.armL.rotation.x = -swing * 0.8; customer.armR.rotation.x = swing * 0.8;
        customer.person.position.y = Math.abs(Math.sin(walk * 7)) * 0.03;
        customer.person.scale.setScalar(0.95 * presence);
      }
      const now = new Date(), sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60, hr = (now.getHours() % 12) + min / 60;
      clock.second.rotation.z = -sec / 60 * Math.PI * 2;
      clock.minute.rotation.z = -min / 60 * Math.PI * 2;
      clock.hour.rotation.z = -hr / 12 * Math.PI * 2;
    },
    dispose() {
      scene.traverse(object => {
        object.geometry?.dispose?.();
        const list = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        for (const m of list) { m.map?.dispose?.(); m.dispose(); }
      });
      mats.clear();
    },
  };
}
