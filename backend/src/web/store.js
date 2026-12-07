'use strict';
const el = id => document.getElementById(id);
// Thông báo tự ẩn sau vài giây; lỗi đăng nhập vẫn hiện trên form cho tới lần thử sau.
let noticeTimer;
const say = text => {
  clearTimeout(noticeTimer); el('notice').textContent = text;
  if (text && el('login').hidden) noticeTimer = setTimeout(() => { el('notice').textContent = ''; }, 5000);
};
let socket, admin, reading, leds, broker, pending;
let session;
function clearPending() { clearTimeout(pending?.timer); pending = null; }
function render() {
  const fresh = leds && Date.now() - Date.parse(leds.receivedAt) < 10000;
  const online = socket?.connected && broker && fresh;
  const chip = el('connection');
  el('connection-text').textContent = !socket?.connected ? 'Chưa kết nối máy chủ' : !broker ? 'MQTT chưa sẵn sàng' : !fresh ? 'Đang chờ ESP32' : 'Đang nhận dữ liệu';
  chip.classList.toggle('status-green', !!online); chip.classList.toggle('status-orange', !online);
  const value = (n, unit) => Number.isFinite(n) ? `${n.toLocaleString('vi-VN')} ${unit}` : '—';
  const temp = el('temp'); temp.replaceChildren(Number.isFinite(reading?.temperature) ? reading.temperature.toLocaleString('vi-VN') : '—');
  if (Number.isFinite(reading?.temperature)) { const u = document.createElement('span'); u.textContent = ' °C'; temp.append(u); }
  el('humidity').textContent = value(reading?.humidity,'%');
  el('motion').textContent = typeof reading?.motion !== 'boolean' ? '—' : reading.motion ? 'Có người' : 'Yên tĩnh';
  el('lights').textContent = !leds ? '—' : leds.ledGreen && leds.ledRed ? 'Cả hai' : leds.ledGreen ? 'Xanh' : leds.ledRed ? 'Đỏ' : 'Tắt';
  el('stamp').textContent = reading?.receivedAt ? new Date(reading.receivedAt).toLocaleTimeString('vi-VN', {hour:'2-digit',minute:'2-digit',second:'2-digit'}) : '—';
  const locked = !admin || !online || !!pending;
  el('controls').disabled = locked;
  // Giải thích vì sao khóa để người dùng không tưởng nút bị hỏng.
  el('state').textContent = !admin ? 'Chỉ tài khoản admin được bật/tắt đèn.'
    : !socket?.connected ? 'Chưa kết nối máy chủ.'
    : !broker ? 'Máy chủ chưa kết nối MQTT broker.'
    : !leds ? 'Đang chờ ESP32 gửi trạng thái đèn. Kiểm tra mạch đã bật và có mạng.'
    : !fresh ? 'ESP32 chưa gửi trạng thái mới trong 10 giây; tạm khóa để tránh điều khiển sai.'
    : pending ? 'Đang chờ ESP32 xác nhận…'
    : leds.mode === 'manual' ? 'Bạn đang bật/tắt từng đèn. Chọn "Tự động" để đèn theo cảm biến chuyển động.'
    : 'Đèn đang tự bật theo cảm biến chuyển động. Gạt công tắc để điều khiển bằng tay.';
  el('state').dataset.tone = admin && socket?.connected && (!leds || !fresh || !broker) ? 'warn' : '';
  for (const key of ['ledGreen', 'ledRed']) {
    const on = leds?.[key] === true;
    el(`lamp-${key}`).classList.toggle('on', on);
    el(`text-${key}`).textContent = !leds ? 'Chưa rõ' : (on ? 'Đang sáng' : 'Đang tắt') + (fresh ? '' : ' (trạng thái cũ)');
    document.querySelector(`[data-led="${key}"]`).setAttribute('aria-checked', String(on));
  }
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === leds?.mode));
}
/** Gạt công tắc khi đang Tự động: chuyển sang Bằng tay và giữ nguyên đèn còn lại. */
function toggleCommand(key) {
  const other = key === 'ledGreen' ? 'ledRed' : 'ledGreen', next = !leds?.[key];
  if (leds?.mode === 'manual') return {mode:'manual', [key]: next};
  return {mode:'manual', [key]: next, ...(typeof leds?.[other] === 'boolean' ? {[other]: leds[other]} : {})};
}
function logout(message = '') {
  session = null; resetTabs();
  socket?.removeAllListeners(); socket?.disconnect(); socket = null;
  clearPending(); admin = broker = false; reading = leds = null;
  el('dashboard').hidden = true; el('login').hidden = false; render(); say(message);
}
el('logout').onclick = () => logout();
el('login').onsubmit = async event => {
  event.preventDefault(); const form = event.currentTarget; const button = form.querySelector('button'); button.disabled = true; say('Đang đăng nhập…');
  try {
    const response = await fetch('/api/auth/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(Object.fromEntries(new FormData(form)))});
    const body = await response.json(); if (!response.ok) throw Error(body.error?.message || 'Đăng nhập thất bại.');
    const {token,user} = body.data; session = {token,user}; admin = user.role === 'admin'; form.elements.password.value = ''; openTab('home');
    // Keep JWT in memory only. Same-origin polling also works without a WebSocket upgrade.
    socket = io({auth:{token},transports:['polling'],autoConnect:false});
    socket.on('connect', render);
    socket.on('connect_error', e => { if (e.data?.code === 'INVALID_TOKEN' || e.data?.code === 'AUTH_REQUIRED') logout('Phiên hết hạn. Hãy đăng nhập lại.'); else { render(); say('Không kết nối được máy chủ.'); } });
    socket.on('disconnect', () => { window.dispatchEvent(new CustomEvent('smartstore:status', {detail:null})); if (pending) say('Mất kết nối. Chưa xác nhận lệnh.'); clearPending(); leds = null; broker = false; render(); });
    socket.on('system:status', s => { broker = s.mqtt?.connected && s.mqtt?.subscribed; window.dispatchEvent(new CustomEvent('smartstore:status', {detail:s})); render(); });
    const sample = r => { if (!reading || Date.parse(r.receivedAt) >= Date.parse(reading.receivedAt)) { reading = r; window.dispatchEvent(new CustomEvent('smartstore:reading', {detail:r})); } render(); };
    socket.on('sensor:latest',sample); socket.on('sensor:update',sample);
    socket.on('led:state', s => { leds = s; render(); });
    socket.on('led:result', r => { if (!pending || r.requestId !== pending.id) return; clearPending(); say(r.status === 'applied' ? 'ESP32 đã xác nhận lệnh.' : r.message || 'Lệnh chưa được xác nhận.'); render(); });
    form.hidden = true; el('dashboard').hidden = false; say(admin ? '' : 'Tài khoản chỉ xem.'); render(); socket.connect();
  } catch (e) { logout(e.message || 'Không thể đăng nhập.'); } finally { button.disabled = false; }
};
function sendCommand(cmd) {
  const req = pending = {id:undefined,timer:setTimeout(() => { clearPending(); say('Không nhận được xác nhận. Kiểm tra trạng thái đèn trước khi thử lại.'); render(); },10000)};
  render(); say('Đang chờ ESP32 xác nhận…'); socket.emit('led:command',cmd, ack => { if (pending === req) req.id = ack?.requestId; });
}
el('controls').onclick = e => {
  const b = e.target.closest('button'); render(); if (!b || b.disabled || el('controls').disabled) return;
  if (b.dataset.mode && b.dataset.mode === leds?.mode) return;
  sendCommand(b.dataset.mode ? {mode:b.dataset.mode} : toggleCommand(b.dataset.led));
};
// Cho mô hình 3D (store3d.js) đọc trạng thái và bật/tắt đèn qua cùng đường lệnh, cùng điều kiện khóa.
window.smartStore = {
  connected: () => !!socket?.connected,
  lastReading: () => reading,
  state() {
    const fresh = leds && Date.now() - Date.parse(leds.receivedAt) < 10000;
    return { ledGreen: leds?.ledGreen === true, ledRed: leds?.ledRed === true, motion: reading?.motion === true,
      temperature: reading?.temperature, humidity: reading?.humidity, online: !!(socket?.connected && fresh), canControl: !el('controls').disabled };
  },
  toggle(key) {
    render();
    if (el('controls').disabled) { say(el('state').textContent || 'Chưa thể điều khiển đèn lúc này.'); return; }
    sendCommand(toggleCommand(key));
  },
};
setInterval(() => { if (!el('dashboard').hidden) render(); },1000);