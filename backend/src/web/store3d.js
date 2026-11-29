// Mô hình cửa hàng 3D trên web: dùng cảnh chung (store3d-scene.js) và trạng thái từ store.js (window.smartStore).
import * as THREE from '/vendor/three.module.js';
import { createStoreScene } from '/store3d-scene.js';

const canvas = document.getElementById('store3d');
const hint = document.getElementById('store3d-hint');
if (canvas) start();

function start() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); }
  catch { hint.textContent = 'Trình duyệt này không hỗ trợ WebGL nên không hiển thị được mô hình 3D.'; return; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const store = createStoreScene();

  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false); store.resize(width, height);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  // Kéo để xoay; chạm/bấm nhanh (không kéo) vào bóng đèn để bật/tắt.
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
    store.rotate(dx, dy);
  });
  canvas.addEventListener('pointerup', e => {
    const tap = drag && drag.moved < 8; drag = null;
    if (!tap) return;
    const rect = canvas.getBoundingClientRect();
    const key = store.pick(e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    if (key) window.smartStore?.toggle(key);
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); store.zoom(e.deltaY > 0 ? 1.08 : 0.92); }, { passive: false });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (canvas.offsetParent === null) { last = now; return; } // tab khác đang mở: không vẽ
    const state = window.smartStore?.state();
    if (state) {
      store.update(state);
      hint.textContent = !state.online ? 'Chưa có dữ liệu mới từ ESP32: mô hình đang hiển thị đèn tắt.'
        : state.canControl ? 'Kéo để xoay · Chạm vào bóng đèn để bật/tắt.' : 'Kéo để xoay. Điều khiển đèn đang tạm khóa.';
    }
    store.tick(now - last); last = now;
    renderer.render(store.scene, store.camera);
  }
  requestAnimationFrame(frame);
}
