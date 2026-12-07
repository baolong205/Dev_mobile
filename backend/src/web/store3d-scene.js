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

/** Chữ số cho màn hình LED 7 đoạn: nhiệt độ 3 ô (xx.x), độ ẩm 2 ô; '-' khi không có số đo mới. */
export function displayDigits({ temperature, humidity, online }) {
  let temp = ['-', '-', '-'], hum = ['-', '-'];
  if (online && Number.isFinite(temperature)) {
    const r = Math.round(Math.min(Math.abs(temperature), 99.9) * 10);
    const tens = Math.floor(r / 100) % 10;
    temp = [temperature < 0 ? '-' : tens ? String(tens) : ' ', String(Math.floor(r / 10) % 10), String(r % 10)];
  }
  if (online && Number.isFinite(humidity)) {
    const v = Math.min(Math.max(Math.round(humidity), 0), 99);
    hum = [v >= 10 ? String(Math.floor(v / 10)) : ' ', String(v % 10)];
  }
  return { temp, hum };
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
  // Gạch men: mỗi viên một sắc hơi khác, vân đá mờ, mép vát sáng/tối, ron gạch.
  const n = 128, tile = 32, a = bytes(C.floorA), b = bytes(C.floorB), g = bytes(C.grout);
  const tex = dataTexture(n, n, (x, y) => {
    const tx = x % tile, ty = y % tile, ti = Math.floor(x / tile), tj = Math.floor(y / tile);
    if (tx < 1 || ty < 1) return g;
    const base = (ti + tj) % 2 ? a : b, seed = hash(ti + 7, tj + 3);
    const vein = Math.sin((x * 0.9 + y * 0.5) * 0.32 + seed * 9) * Math.sin((x - y) * 0.11 + seed * 4) * 5;
    const bevel = tx === 1 || ty === 1 ? 9 : tx === tile - 1 || ty === tile - 1 ? -11 : 0;
    const v = (seed - 0.5) * 12 + vein + (hash(x, y) - 0.5) * 4 + bevel;
    return base.map(c => c + v);
  }, false);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 2.25);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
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
function wire(parent, points, color, radius = 0.018) {
  const path = new THREE.CurvePath();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
  return mesh(new THREE.TubeGeometry(path, 24 * (points.length - 1), radius, 6, false), mat(color, { roughness: 0.5 }), parent, 0, 0, 0, false);
}
const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const clampByte = v => Math.max(0, Math.min(255, Math.round(v)));
const bytes = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
function dataTexture(w, h, pixel, nearest = true) {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = pixel(x, y), i = (y * w + x) * 4;
    data[i] = clampByte(r); data[i + 1] = clampByte(g); data[i + 2] = clampByte(b); data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  if (nearest) tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
  return tex;
}
/** Quang cảnh ngoài cửa sổ: trời chuyển màu, dãy nhà phố có cửa sổ sáng đèn. */
function outsideTexture() {
  const w = 60, h = 34, sky = [bytes(0x9fd3f7), bytes(0xe6f3fb)];
  const tops = Array.from({ length: w }, (_, x) => 10 + Math.floor(hash(Math.floor(x / 7), 3) * 12));
  return dataTexture(w, h, (x, y) => {
    // DataTexture: hàng 0 là đáy ảnh.
    const top = tops[x], house = y < top, edge = x % 7 === 0;
    if (!house) { const t = (y - top) / (h - top); return sky[0].map((c, k) => c + (sky[1][k] - c) * (1 - t)); }
    if (y < 3) return bytes(0x8c8f94);                                   // vỉa hè
    const tone = bytes([0xf2c6a0, 0xd8e2dc, 0xf7d9a8, 0xc9d6ea, 0xf4b6b6][Math.floor(x / 7) % 5]);
    const win = !edge && x % 7 !== 6 && (x % 7) % 2 === 1 && y % 4 === 1 && y > 4 && y < top - 1;
    if (win) return hash(x, y) > 0.45 ? bytes(0xfff1b8) : bytes(0x5b6b7c);
    return edge ? tone.map(c => c * 0.8) : tone;
  });
}
/** Mã QR thanh toán (hoa văn giả lập: ba ô định vị và các chấm ngẫu nhiên cố định). */
function qrTexture() {
  const n = 25, finder = (x, y) => {
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      const dx = x - ox, dy = y - oy;
      if (dx >= 0 && dx < 7 && dy >= 0 && dy < 7) return (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5)) ? 1 : 0;
      if (dx >= -1 && dx <= 7 && dy >= -1 && dy <= 7) return 0;
    }
    return -1;
  };
  return dataTexture(n + 2, n + 2, (x, y) => {
    if (x === 0 || y === 0 || x === n + 1 || y === n + 1) return [255, 255, 255];
    const f = finder(x - 1, y - 1), dark = f === -1 ? hash(x * 3, y * 7) > 0.5 : f === 1;
    return dark ? [20, 24, 33] : [255, 255, 255];
  });
}

/** Chữ điểm ảnh 5×7 dựng bằng InstancedMesh (không cần font hay canvas 2D). Tâm chữ ở gốc, mặt chữ hướng +z. */
const GLYPHS = {
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'], O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'], N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'], C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  '°': ['01100', '10010', '10010', '01100', '00000', '00000', '00000'], '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
};
function pixelText(text, pixel, color, intensity = 1.2) {
  const cells = [];
  [...text].forEach((ch, n) => (GLYPHS[ch] || []).forEach((row, r) => [...row].forEach((bit, c) => { if (bit === '1') cells.push([n * 6 + c, r]); })));
  const cols = text.length * 6 - 1;
  const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(pixel * 0.86, pixel * 0.86, pixel * 0.5), material, Math.max(cells.length, 1));
  const m = new THREE.Matrix4();
  cells.forEach(([c, r], i) => { m.makeTranslation((c - (cols - 1) / 2) * pixel, (3 - r) * pixel, 0); inst.setMatrixAt(i, m); });
  return inst;
}
function placeText(scene, text, pixel, color, x, y, z, rotationY = 0, intensity) {
  const t = pixelText(text, pixel, color, intensity);
  t.position.set(x, y, z); t.rotation.y = rotationY; scene.add(t); return t;
}

/** Một ô LED 7 đoạn (a–g) trên mặt phẳng hướng +z; trả về các đoạn để đổi vật liệu sáng/tắt. */
const SEGMENTS = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '' };
function sevenSegmentDigit(scene, x, y, z, w, h, t, offMaterial, keep) {
  const spec = { a: [0, h / 2, w, t], b: [w / 2, h / 4, t, h / 2], c: [w / 2, -h / 4, t, h / 2], d: [0, -h / 2, w, t],
    e: [-w / 2, -h / 4, t, h / 2], f: [-w / 2, h / 4, t, h / 2], g: [0, 0, w, t] };
  const segs = {};
  for (const [name, [dx, dy, sw, sh]] of Object.entries(spec)) { segs[name] = mesh(new THREE.BoxGeometry(sw, sh, 0.012), offMaterial, scene, x + dx, y + dy, z, false); keep.add(segs[name]); }
  return segs;
}
function showDigit(segs, ch, on, off) { const lit = SEGMENTS[ch] ?? ''; for (const [name, s] of Object.entries(segs)) s.material = lit.includes(name) ? on : off; }

/** Nhiều vật giống nhau trong một lần vẽ. place(item) → [x, y, z] hoặc Matrix4; color(item) → THREE.Color. */
function instanced(scene, geometry, material, list, place, color) {
  if (!list.length) return null;
  const inst = new THREE.InstancedMesh(geometry, material, list.length), m = new THREE.Matrix4();
  list.forEach((item, i) => {
    const p = place(item, i);
    inst.setMatrixAt(i, p.isMatrix4 ? p : m.makeTranslation(...p));
    if (color) inst.setColorAt(i, color(item, i));
  });
  inst.castShadow = true; inst.receiveShadow = true; scene.add(inst); return inst;
}

/**
 * Gộp các khối tĩnh cùng vật liệu thành một lưới để giảm số lần vẽ (quan trọng trên điện thoại).
 * Bỏ qua vật cần đổi trạng thái/chuyển động (keep), vật trong suốt, InstancedMesh và vật nằm trong nhóm.
 */
function mergeStatic(scene, keep) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  for (const obj of scene.children) {
    if (!obj.isMesh || obj.isInstancedMesh || keep.has(obj) || Array.isArray(obj.material) || obj.material.transparent) continue;
    const key = obj.material.uuid + (obj.castShadow ? '+' : '-');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(obj);
  }
  const p = new THREE.Vector3(), n = new THREE.Vector3(), normalMatrix = new THREE.Matrix3();
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let vertices = 0, indices = 0;
    for (const { geometry: g } of list) { vertices += g.attributes.position.count; indices += g.index ? g.index.count : g.attributes.position.count; }
    const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2);
    const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
    let v = 0, k = 0;
    for (const object of list) {
      const g = object.geometry, pos = g.attributes.position, nor = g.attributes.normal, tex = g.attributes.uv;
      normalMatrix.getNormalMatrix(object.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(object.matrixWorld).toArray(position, (v + i) * 3);
        if (nor) n.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize().toArray(normal, (v + i) * 3);
        if (tex) { uv[(v + i) * 2] = tex.getX(i); uv[(v + i) * 2 + 1] = tex.getY(i); }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) index[k++] = g.index.getX(i) + v;
      else for (let i = 0; i < pos.count; i++) index[k++] = i + v;
      v += pos.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    const merged = new THREE.Mesh(geometry, list[0].material);
    merged.castShadow = list[0].castShadow; merged.receiveShadow = true; merged.matrixAutoUpdate = false;
    for (const object of list) scene.remove(object);
    scene.add(merged);
  }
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
  // Mép cắt trên đỉnh tường (kiểu mô hình kiến trúc) và ốp chân tường có rãnh.
  box(scene, 9.0, 0.03, 0.16, 0x5b616b, 0.5, 3.415, -3);
  box(scene, 0.16, 0.03, 7.0, 0x5b616b, -4, 3.415, 0.5);
  for (let x = -3.7; x < 4.95; x += 0.3) box(scene, 0.012, 0.6, 0.012, 0xe2d9cb, x, 0.45, -2.918);
  for (let z = -2.7; z < 3.95; z += 0.3) if (z < 1.6 || z > 3.2) box(scene, 0.012, 0.6, 0.012, 0xe2d9cb, -3.918, 0.45, z);
  // Cửa sổ trên tường sau (khung gỗ, phố bên ngoài, kính, song chia ô, rèm sáo kéo lên một nửa).
  box(scene, 1.7, 1.05, 0.08, C.woodDark, -0.95, 2.55, -2.92);
  mesh(new THREE.PlaneGeometry(1.5, 0.85), new THREE.MeshBasicMaterial({ map: outsideTexture() }), scene, -0.95, 2.55, -2.875, false);
  box(scene, 1.5, 0.85, 0.02, C.glass, -0.95, 2.55, -2.865, { transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3 });
  box(scene, 0.05, 0.85, 0.06, C.woodDark, -0.95, 2.55, -2.86);
  box(scene, 1.5, 0.05, 0.06, C.woodDark, -0.95, 2.55, -2.86);
  box(scene, 1.8, 0.06, 0.18, C.woodDark, -0.95, 2.0, -2.86);
  box(scene, 1.6, 0.06, 0.08, 0xe7e5e4, -0.95, 3.0, -2.83);
  for (let i = 0; i < 6; i++) box(scene, 1.5, 0.012, 0.06, 0xf5f5f4, -0.95, 2.94 - i * 0.04, -2.82).rotation.x = 0.5;
  cyl(scene, 0.004, 0.004, 0.55, 0xd6d3d1, -0.3, 2.7, -2.8, {}, 4);
  // Máy lạnh treo tường trái: thân, khe gió, đèn báo, ống đi lên trần.
  box(scene, 0.24, 0.3, 1.0, 0xfafafa, -3.8, 2.95, 0.6, { roughness: 0.4 });
  box(scene, 0.02, 0.06, 0.92, 0x4b5563, -3.675, 2.83, 0.6);
  for (let i = 0; i < 3; i++) box(scene, 0.012, 0.008, 0.92, 0xd1d5db, -3.672, 2.9 + i * 0.035, 0.6);
  box(scene, 0.01, 0.018, 0.018, C.green, -3.675, 3.04, 1.0, { emissive: C.green, emissiveIntensity: 1.2 });
  box(scene, 0.07, 0.3, 0.07, 0xf3f4f6, -3.85, 3.25, 0.18);
  // Biển LỐI RA (EXIT) phát sáng trên cửa; biển OPEN treo trên kính cửa.
  box(scene, 0.05, 0.24, 0.62, 0x15803d, -3.9, 2.62, 2.4, { emissive: 0x16a34a, emissiveIntensity: 0.7 });
  placeText(scene, 'EXIT', 0.02, 0xffffff, -3.868, 2.62, 2.4, Math.PI / 2, 1.0);
  box(scene, 0.02, 0.2, 0.54, C.black, -3.88, 1.72, 2.62);
  placeText(scene, 'OPEN', 0.02, 0xff5a5f, -3.866, 1.72, 2.62, Math.PI / 2, 1.8);
  cyl(scene, 0.004, 0.004, 0.25, 0x9ca3af, -3.88, 1.93, 2.45, {}, 4);
  cyl(scene, 0.004, 0.004, 0.25, 0x9ca3af, -3.88, 1.93, 2.79, {}, 4);
  // Bình chữa cháy cạnh cửa: giá treo, thân, van, vòi, biển báo.
  box(scene, 0.03, 0.12, 0.2, C.metalDark, -3.91, 0.75, 3.55);
  cyl(scene, 0.09, 0.09, 0.48, 0xdc2626, -3.8, 0.55, 3.55, { roughness: 0.35 });
  cyl(scene, 0.035, 0.05, 0.08, C.black, -3.8, 0.83, 3.55);
  box(scene, 0.16, 0.025, 0.03, C.black, -3.8, 0.88, 3.55);
  wire(scene, [[-3.8, 0.85, 3.6], [-3.8, 0.82, 3.68], [-3.8, 0.45, 3.68]], C.black, 0.012);
  box(scene, 0.02, 0.2, 0.2, 0xdc2626, -3.91, 1.15, 3.55);
  box(scene, 0.005, 0.1, 0.06, 0xffffff, -3.898, 1.15, 3.55);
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
  // Biển hiệu đèn LED "SMART STORE" trên tường sau.
  box(scene, 2.3, 0.4, 0.06, C.black, 3.55, 3.13, -2.89);
  box(scene, 2.36, 0.46, 0.03, 0x374151, 3.55, 3.13, -2.915);
  placeText(scene, 'SMART', 0.034, 0xf472b6, 2.98, 3.13, -2.85, 0, 1.6);
  placeText(scene, 'STORE', 0.034, 0x2dd4bf, 4.12, 3.13, -2.85, 0, 1.6);
}

function buildShelves(scene, items) {
  // Kệ gondola: trụ, mặt kệ, dải nhãn giá; hàng hoá gom vào items rồi vẽ bằng InstancedMesh (flushProducts).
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
}

/** Kệ giữa hai mặt (thấp, không che kệ tường): snack trên cùng, lọ/lon giữa, hộp dưới; biển SALE trên đầu. */
function buildIsland(scene, items) {
  const x = -1.45, z = -0.75, len = 1.9;
  box(scene, len, 0.1, 0.8, C.metalDark, x, 0.05, z);
  box(scene, len, 1.0, 0.03, 0xe5e7eb, x, 0.6, z);
  for (const dx of [-len / 2, len / 2]) box(scene, 0.05, 1.12, 0.82, C.metalDark, x + dx, 0.56, z);
  for (let level = 0; level < 3; level++) {
    const y = 0.14 + level * 0.44;
    box(scene, len, 0.035, 0.78, C.metal, x, y, z, { metalness: 0.4, roughness: 0.45 });
    for (const side of [-1, 1]) {
      box(scene, len, 0.05, 0.015, 0xffffff, x, y - 0.02, z + side * 0.395);
      for (let p = 0; p < 5; p++) box(scene, 0.12, 0.035, 0.005, [0xfde047, 0xf87171][(p + level) % 2], x - 0.76 + p * 0.38, y - 0.02, z + side * 0.404);
      const kind = level === 2 ? 'bag' : level === 1 ? (side > 0 ? 'jar' : 'can') : 'box';
      const count = { box: 6, bag: 7, jar: 8, can: 9 }[kind];
      for (let i = 0; i < count; i++) items[kind].push([x - 0.8 + i * (1.6 / (count - 1)), y + 0.018, z + side * 0.2, (i * 3 + level + (side > 0 ? 5 : 0)) % C.products.length]);
    }
  }
  for (const dx of [-0.55, 0.55]) cyl(scene, 0.015, 0.015, 0.62, C.metal, x + dx, 1.38, z, { metalness: 0.7, roughness: 0.3 }, 8);
  box(scene, 1.2, 0.3, 0.04, 0xf47c7c, x, 1.62, z);
  placeText(scene, 'SALE', 0.042, 0xffffff, x, 1.62, z + 0.024, 0, 0.6);
  placeText(scene, 'SALE', 0.042, 0xffffff, x, 1.62, z - 0.024, Math.PI, 0.6);
}

/** Vẽ toàn bộ hàng hoá đã gom: thân sản phẩm, nhãn, nắp chai/lon/lọ, gói snack có mép hàn. */
function flushProducts(scene, items) {
  const color = ([, , , ci]) => new THREE.Color(C.products[ci]);
  const label = ([, , , ci]) => new THREE.Color(C.products[ci]).lerp(new THREE.Color(0xffffff), 0.65);
  const plain = (roughness, metalness = 0) => new THREE.MeshStandardMaterial({ roughness, metalness });
  const at = dy => ([x, y, z]) => [x, y + dy, z];
  instanced(scene, new THREE.BoxGeometry(0.26, 0.42, 0.18), plain(0.6), items.box, at(0.21), color);
  instanced(scene, new THREE.BoxGeometry(0.2, 0.14, 0.186), plain(0.5), items.box, at(0.25), label);
  instanced(scene, new THREE.CylinderGeometry(0.06, 0.08, 0.44, 12), plain(0.35), items.bottle, at(0.22), color);
  instanced(scene, new THREE.CylinderGeometry(0.073, 0.078, 0.13, 12), plain(0.5), items.bottle, at(0.16), label);
  instanced(scene, new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10), mat(0xffffff), items.bottle, at(0.47));
  instanced(scene, new THREE.CylinderGeometry(0.075, 0.075, 0.2, 14), plain(0.35, 0.5), items.can, at(0.1), color);
  instanced(scene, new THREE.CylinderGeometry(0.068, 0.075, 0.014, 14), mat(0xd1d5db, { metalness: 0.8, roughness: 0.3 }), items.can, at(0.205));
  instanced(scene, new THREE.CylinderGeometry(0.09, 0.09, 0.26, 14), plain(0.2), items.jar, at(0.13), color);
  instanced(scene, new THREE.CylinderGeometry(0.094, 0.094, 0.05, 14), mat(0xd4a373, { metalness: 0.5, roughness: 0.35 }), items.jar, at(0.285));
  instanced(scene, new THREE.SphereGeometry(0.5, 14, 10).scale(0.24, 0.34, 0.13), plain(0.35, 0.3), items.bag, at(0.17), color);
  instanced(scene, new THREE.BoxGeometry(0.17, 0.025, 0.05), mat(0xe5e7eb, { metalness: 0.6, roughness: 0.3 }), items.bag, at(0.335));
}

/** Quầy trái cây hai bậc: sọt gỗ đầy cam, táo, chanh, xoài, thanh long, nho; thẻ giá trước mỗi sọt. */
function buildProduce(scene) {
  const cx = 4.05, cz = 1.75;
  box(scene, 1.7, 0.06, 0.5, C.wood, cx, 0.55, cz + 0.22);
  box(scene, 1.7, 0.06, 0.5, C.wood, cx, 0.85, cz - 0.26);
  box(scene, 1.7, 0.3, 0.04, C.woodDark, cx, 0.7, cz - 0.03);
  for (const dx of [-0.82, 0.82]) for (const [dz, h] of [[0.44, 0.55], [-0.48, 0.85]]) box(scene, 0.06, h, 0.06, C.woodDark, cx + dx, h / 2, cz + dz);
  const kinds = [[0xf59e0b, 0.062], [0xdc2626, 0.06], [0x84cc16, 0.048], [0xfacc15, 0.058], [0xec4899, 0.072], [0x7c3aed, 0.034]];
  const fruits = [], q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let k = 0;
  for (const [tierY, tierZ] of [[0.58, cz + 0.22], [0.88, cz - 0.26]]) {
    for (const dx of [-0.55, 0, 0.55]) {
      const [tint, r] = kinds[k++], crateX = cx + dx;
      box(scene, 0.5, 0.14, 0.42, 0xc89b6d, crateX, tierY + 0.07, tierZ);
      for (const sy of [0.035, 0.105]) box(scene, 0.5, 0.012, 0.005, 0x9c7650, crateX, tierY + sy, tierZ + 0.212);
      box(scene, 0.12, 0.07, 0.006, 0xffffff, crateX, tierY + 0.07, tierZ + 0.216);
      box(scene, 0.08, 0.012, 0.004, 0xdc2626, crateX, tierY + 0.08, tierZ + 0.22);
      const nx = Math.floor(0.46 / (2 * r)), nz = Math.floor(0.38 / (2 * r));
      for (let layer = 0; layer < 2; layer++) for (let i = 0; i < nx - layer; i++) for (let j = 0; j < nz - layer; j++) {
        const fx = crateX + (i - (nx - 1 - layer) / 2) * 2 * r, fz = tierZ + (j - (nz - 1 - layer) / 2) * 2 * r;
        fruits.push([p.set(fx, tierY + 0.14 + r * (1 + layer * 1.4), fz).clone(), r * (0.9 + hash(i + k, j) * 0.2), tint, hash(j, i + k)]);
      }
    }
  }
  instanced(scene, new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ roughness: 0.45 }), fruits,
    ([pos, r]) => new THREE.Matrix4().compose(pos, q, s.setScalar(r)),
    ([, , tint, v]) => new THREE.Color(tint).multiplyScalar(0.85 + v * 0.3));
  // Bảng giá phấn đen trên cột.
  cyl(scene, 0.02, 0.02, 0.4, C.woodDark, cx + 0.82, 1.05, cz - 0.48, {}, 8);
  box(scene, 0.5, 0.32, 0.03, 0x1f2937, cx + 0.82, 1.3, cz - 0.46);
  box(scene, 0.54, 0.36, 0.02, C.wood, cx + 0.82, 1.3, cz - 0.48);
  for (let i = 0; i < 3; i++) box(scene, 0.3 - i * 0.06, 0.018, 0.005, 0xf8fafc, cx + 0.78 + i * 0.03, 1.38 - i * 0.07, cz - 0.443);
}

/** Tủ kem nắp kính: thân, lòng tủ sáng xanh, hộp kem nhiều màu, hai cánh kính lùa, dải KEM phía trước. */
function buildFreezer(scene) {
  const fx = 4.0, fz = -0.9;
  box(scene, 1.6, 0.6, 0.8, 0xf8fafc, fx, 0.33, fz);
  box(scene, 1.62, 0.05, 0.82, C.metalDark, fx, 0.025, fz);
  for (const dz of [-0.375, 0.375]) box(scene, 1.6, 0.22, 0.05, 0xf8fafc, fx, 0.74, fz + dz);
  for (const dx of [-0.775, 0.775]) box(scene, 0.05, 0.22, 0.8, 0xf8fafc, fx + dx, 0.74, fz);
  box(scene, 1.5, 0.02, 0.7, 0xcfeaf7, fx, 0.64, fz, { emissive: 0x9bd3f0, emissiveIntensity: 0.35 });
  const tubs = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) tubs.push([fx - 0.6 + i * 0.24, 0.71, fz - 0.22 + j * 0.22, (i * 2 + j) % C.products.length]);
  instanced(scene, new THREE.BoxGeometry(0.2, 0.12, 0.18), new THREE.MeshStandardMaterial({ roughness: 0.5 }), tubs, ([x, y, z]) => [x, y, z], ([, , , ci]) => new THREE.Color(C.products[ci]));
  instanced(scene, new THREE.BoxGeometry(0.205, 0.02, 0.185), mat(0xffffff), tubs, ([x, y, z]) => [x, y + 0.065, z]);
  for (const dx of [-0.37, 0.37]) box(scene, 0.78, 0.02, 0.72, C.glass, fx + dx, 0.86 + (dx > 0 ? 0.022 : 0), fz, { transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.3 });
  for (const dx of [-0.37, 0.37]) box(scene, 0.02, 0.025, 0.12, C.metal, fx + dx + 0.34, 0.9, fz, { metalness: 0.8, roughness: 0.3 });
  box(scene, 1.4, 0.2, 0.02, 0x2563eb, fx, 0.36, fz + 0.405, { emissive: 0x1d4ed8, emissiveIntensity: 0.3 });
  placeText(scene, 'KEM', 0.026, 0xffffff, fx, 0.36, fz + 0.42, 0, 0.8);
}

/** Camera an ninh ở góc tường sau, quay về phía quầy; đèn đỏ báo đang ghi. */
function buildCamera(scene) {
  box(scene, 0.14, 0.14, 0.03, 0xe5e7eb, 4.72, 2.72, -2.91);
  box(scene, 0.04, 0.04, 0.22, 0xe5e7eb, 4.72, 2.72, -2.8);
  const cam = new THREE.Group(); cam.position.set(4.72, 2.66, -2.66); scene.add(cam);
  cam.lookAt(0.8, 0.6, 1.0);
  const part = (geometry, color, z, opts) => { const m = new THREE.Mesh(geometry, mat(color, opts)); m.position.z = z; cam.add(m); return m; };
  part(new THREE.BoxGeometry(0.13, 0.13, 0.32), 0xf8fafc, 0, { roughness: 0.4 });
  part(new THREE.BoxGeometry(0.17, 0.02, 0.36), 0xe5e7eb, 0.01).position.y = 0.075;
  part(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), C.black, 0.17).rotation.x = Math.PI / 2;
  part(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16), 0x1e3a8a, 0.186, { metalness: 0.6, roughness: 0.1 }).rotation.x = Math.PI / 2;
  const rec = part(new THREE.SphereGeometry(0.012, 8, 6), 0xef4444, 0.165, { emissive: 0xef4444, emissiveIntensity: 1.5 });
  rec.position.set(0.045, 0.045, 0.165);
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
  // Kệ mã QR thanh toán (mặt hướng khách), máy in hoá đơn có cuộn giấy, hai hũ kẹo, thùng rác cạnh quầy.
  const qr = new THREE.Group(); qr.position.set(cx + 1.12, 1.1, cz + 0.32); qr.rotation.set(-0.25, -0.35, 0); scene.add(qr);
  const qrFrame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.015), mat(0x2563eb)); qrFrame.position.y = 0.15; qr.add(qrFrame);
  const qrCode = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: qrTexture() })); qrCode.position.set(0, 0.13, 0.009); qr.add(qrCode);
  const qrTop = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.002), mat(0xffffff)); qrTop.position.set(0, 0.255, 0.009); qr.add(qrTop);
  box(scene, 0.16, 0.012, 0.1, 0x1e3a8a, cx + 1.12, 1.085, cz + 0.3);
  box(scene, 0.2, 0.12, 0.22, 0x374151, cx + 1.1, 1.14, cz - 0.3);
  box(scene, 0.08, 0.004, 0.12, 0xffffff, cx + 1.1, 1.2, cz - 0.16).rotation.x = -0.6;
  box(scene, 0.12, 0.01, 0.05, 0x111827, cx + 1.1, 1.205, cz - 0.3);
  const candies = [];
  for (const [jx, color] of [[cx - 1.1, 0xf472b6], [cx - 0.88, 0x60a5fa]]) {
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 18), new THREE.MeshStandardMaterial({ color: C.glass, transparent: true, opacity: 0.35, roughness: 0.05 }), scene, jx, 1.18, cz + 0.32, false);
    cyl(scene, 0.08, 0.08, 0.035, color, jx, 1.295, cz + 0.32);
    for (let i = 0; i < 16; i++) candies.push([jx + (hash(i, jx) - 0.5) * 0.09, 1.1 + Math.floor(i / 5) * 0.035, cz + 0.32 + (hash(jx, i) - 0.5) * 0.09, i]);
  }
  instanced(scene, new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.3 }), candies, ([x, y, z]) => [x, y, z], ([, , , i]) => new THREE.Color(C.products[i % C.products.length]));
  cyl(scene, 0.17, 0.14, 0.5, 0x6b7280, cx + 1.0, 0.25, cz + 1.1, { roughness: 0.5 }, 20);
  cyl(scene, 0.18, 0.18, 0.04, 0x4b5563, cx + 1.0, 0.52, cz + 1.1, {}, 20);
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
  // Mắt, cổ áo, bàn tay, giày và giỏ hàng cầm ở tay phải.
  for (const ex of [-0.055, 0.055]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mat(C.black)); eye.position.set(ex, 1.64, 0.15); person.add(eye); }
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.26), mat(0xffffff)); collar.position.y = 1.47; person.add(collar);
  for (const arm of [armL, armR]) { const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(C.skin)); hand.position.y = -0.63; arm.add(hand); }
  for (const leg of [legL, legR]) { const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.26), mat(0x111827)); shoe.position.set(0, -0.79, 0.04); leg.add(shoe); }
  const basket = new THREE.Group(); basket.position.set(0.04, -0.78, 0); armR.add(basket);
  const basketBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.34), mat(0xdc2626)); basketBody.position.y = -0.04; basket.add(basketBody);
  const basketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI), mat(C.black)); basketHandle.position.y = 0.04; basketHandle.rotation.y = Math.PI / 2; basket.add(basketHandle);
  for (const [dz, color] of [[-0.08, 0xf2a65a], [0.07, 0x84c69b]]) { const item = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.1), mat(color)); item.position.set(0, 0.06, dz); basket.add(item); }
  person.scale.setScalar(0.95); person.visible = false; scene.add(person);
  return { person, legL, legR, armL, armR };
}

/**
 * Tạo cảnh. Người gọi tự tạo renderer (WebGLRenderer trên canvas hoặc trên context expo-gl).
 * Nếu bật renderer.shadowMap.enabled thì có đổ bóng (web bật, app tắt cho nhẹ).
 * Trả về: scene, camera, update(state), rotate(dx, dy), zoom(factor), resize(w, h), pick(x, y, w, h), tick(ms), dispose().
 * state: { ledGreen, ledRed, motion, temperature, humidity, online }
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

  const keep = new Set(); // vật đổi theo trạng thái: không gộp lưới
  const items = { box: [], bottle: [], can: [], jar: [], bag: [] };
  buildRoom(scene); buildShelves(scene, items); buildIsland(scene, items); flushProducts(scene, items);
  buildFridge(scene); buildCounter(scene); buildProduce(scene); buildFreezer(scene); buildCamera(scene);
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
  const powerLed = mesh(new THREE.BoxGeometry(0.025, 0.025, 0.01), new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 }), scene, px + 0.02, 2.4, pz + 0.135, false);
  // Đèn TX xanh dương trên ESP32: chớp mỗi 2 giây khi có dữ liệu mới (đúng nhịp ESP32 gửi bản tin).
  const txLed = mesh(new THREE.BoxGeometry(0.025, 0.025, 0.01), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x3b82f6, emissiveIntensity: 0 }), scene, px + 0.06, 2.4, pz + 0.135, false);
  keep.add(powerLed); keep.add(txLed);
  for (let i = 0; i < 8; i++) box(scene, 0.012, 0.02, 0.015, 0xfacc15, px - 0.33 + i * 0.05, 2.21, pz + 0.12);
  box(scene, 0.06, 0.06, 0.04, 0x1f2937, px + 0.4, 2.22, pz + 0.11);
  // Hai LED 5 mm thật trên breadboard (cùng trạng thái với đèn treo), điện trở và dây cắm từ ESP32.
  const boardLeds = {};
  for (const [key, color, x, wireColor] of [['ledGreen', C.green, px + 0.22, 0x16a34a], ['ledRed', C.red, px + 0.32, 0xb91c1c]]) {
    const material = new THREE.MeshStandardMaterial({ color: C.off, emissive: color, emissiveIntensity: 0, roughness: 0.2 });
    const body = mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.04, 14), material, scene, x, 2.0, pz + 0.12, false); body.rotation.x = Math.PI / 2;
    const dome = mesh(new THREE.SphereGeometry(0.02, 14, 10), material, scene, x, 2.0, pz + 0.14, false);
    keep.add(body); keep.add(dome); boardLeds[key] = material;
    box(scene, 0.012, 0.05, 0.012, 0xe7c9a0, x, 1.93, pz + 0.11);
    wire(scene, [[x - 0.3, 2.2, pz + 0.12], [x - 0.3, 2.12, pz + 0.14], [x, 2.12, pz + 0.14], [x, 2.05, pz + 0.12]], wireColor, 0.008);
  }
  // DHT22 (hộp trắng có rãnh) cạnh nhiệt kế.
  box(scene, 0.16, 0.24, 0.07, 0xf8fafc, 3.2, 1.6, -2.86);
  for (let i = 0; i < 5; i++) box(scene, 0.12, 0.012, 0.01, 0x94a3b8, 3.2, 1.52 + i * 0.04, -2.82);
  // Màn hình LED 7 đoạn dưới hộp điện: nhiệt độ (cam) và độ ẩm (xanh ngọc) lấy từ DHT22.
  const dx0 = 2.15, dy0 = 1.3, dz0 = -2.86;
  box(scene, 1.24, 0.4, 0.05, C.black, dx0, dy0, dz0 - 0.04);
  box(scene, 1.16, 0.32, 0.01, 0x0b0f14, dx0, dy0, dz0 - 0.012);
  const segOff = new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.6 });
  const tempOn = new THREE.MeshStandardMaterial({ color: 0xffb020, emissive: 0xff9f0a, emissiveIntensity: 1.6 });
  const humOn = new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x2dd4bf, emissiveIntensity: 1.6 });
  const tempDigits = [-0.48, -0.35, -0.19].map(x => sevenSegmentDigit(scene, dx0 + x, dy0, dz0, 0.1, 0.2, 0.022, segOff, keep));
  const decimal = mesh(new THREE.BoxGeometry(0.026, 0.026, 0.012), segOff, scene, dx0 - 0.27, dy0 - 0.1, dz0, false); keep.add(decimal);
  placeText(scene, '°C', 0.016, 0xffb020, dx0 - 0.04, dy0 + 0.04, dz0, 0, 1.4);
  const humDigits = [0.2, 0.33].map(x => sevenSegmentDigit(scene, dx0 + x, dy0, dz0, 0.1, 0.2, 0.022, segOff, keep));
  placeText(scene, '%', 0.02, 0x5eead4, dx0 + 0.47, dy0, dz0, 0, 1.4);
  wire(scene, [[3.2, 1.48, pz + 0.12], [3.2, 1.3, pz + 0.12], [dx0 + 0.62, 1.3, pz + 0.12]], 0x2563eb, 0.012);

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

  for (const { bulb } of Object.values(lights)) keep.add(bulb);
  for (const object of [fill, bulbBottom, pirDome]) keep.add(object);
  mergeStatic(scene, keep);

  let state = { ledGreen: false, ledRed: false, motion: false, temperature: null, humidity: null, online: false };
  let time = 0, walk = 0, presence = 0;

  function applyState() {
    for (const key of ['ledGreen', 'ledRed']) {
      const on = state.online && state[key] === true, light = lights[key];
      light.material.color.set(on ? light.color : C.off);
      light.material.emissiveIntensity = on ? 1.8 : 0;
      light.glow.intensity = on ? 9 : 0;
      light.halo.material.opacity = on ? 0.22 : 0;
      boardLeds[key].color.set(on ? light.color : C.off);
      boardLeds[key].emissiveIntensity = on ? 2.2 : 0;
    }
    powerLed.material.emissiveIntensity = state.online ? 1.5 : 0.1;
    const digits = displayDigits(state);
    digits.temp.forEach((ch, i) => showDigit(tempDigits[i], ch, tempOn, segOff));
    digits.hum.forEach((ch, i) => showDigit(humDigits[i], ch, humOn, segOff));
    decimal.material = digits.temp[2] === '-' ? segOff : tempOn;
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
      txLed.material.emissiveIntensity = state.online && time % 2000 < 160 ? 2.5 : 0;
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
      for (const m of [segOff, tempOn, humOn]) m.dispose(); // vật liệu màn hình LED có thể đang không gắn vào lưới nào
      mats.clear();
    },
  };
}
