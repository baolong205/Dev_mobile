// Chép cảnh 3D dùng chung sang trang web của backend, đổi import 'three' thành file do backend phục vụ.
// Chạy: npm run sync:web3d   (kiểm tra không ghi: npm run sync:web3d -- --check)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../src/three/storeScene.js', import.meta.url));
const target = fileURLToPath(new URL('../../backend/src/web/store3d-scene.js', import.meta.url));
export function webVersion(code) {
  const header = '// TỰ SINH từ mobile/src/three/storeScene.js bằng `npm run sync:web3d` — đừng sửa trực tiếp.\n';
  return header + code.replace(/\r\n/g, '\n').replace("from 'three';", "from '/vendor/three.module.js';");
}
const expected = webVersion(readFileSync(source, 'utf8'));
if (process.argv.includes('--check')) {
  let current = '';
  try { current = readFileSync(target, 'utf8').replace(/\r\n/g, '\n'); } catch { /* chưa có */ }
  if (current !== expected) { console.error('store3d-scene.js chưa đồng bộ. Chạy: npm run sync:web3d'); process.exit(1); }
  console.log('store3d-scene.js đã đồng bộ.');
} else {
  writeFileSync(target, expected);
  console.log('Đã cập nhật backend/src/web/store3d-scene.js');
}
