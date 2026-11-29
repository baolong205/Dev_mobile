'use strict';
const el = id => document.getElementById(id);
const say = text => { el('notice').textContent = text; };
let socket, admin, reading, leds, broker, pending;
let session;
function clearPending() { clearTimeout(pending?.timer); pending = null; }
function render() {
  const fresh = leds && Date.now() - Date.parse(leds.receivedAt) < 10000;
  el('connection').textContent = !socket?.connected ? 'Chưa kết nối máy chủ.' : !broker ? 'MQTT chưa sẵn sàng.' : !fresh ? 'Đang chờ dữ liệu mới từ ESP32.' : 'Đang nhận dữ liệu ESP32.';
  const value = (n, unit) => Number.isFinite(n) ? `${n} ${unit}` : '—';
  el('temp').textContent = value(reading?.temperature,'°C'); el('humidity').textContent = value(reading?.humidity,'%');
  el('motion').textContent = typeof reading?.motion !== 'boolean' ? '—' : reading.motion ? 'Có' : 'Không';
  el('stamp').textContent = reading?.receivedAt ? new Date(reading.receivedAt).toLocaleString('vi-VN') : '—';
  el('state').textContent = leds ? `${leds.mode === 'manual' ? 'Thủ công' : 'Tự động'} · Xanh: ${leds.ledGreen?'bật':'tắt'} · Đỏ: ${leds.ledRed?'bật':'tắt'}` : 'Chưa có trạng thái.';
  el('controls').disabled = !admin || !socket?.connected || !broker || !fresh || !!pending;
  for (const button of document.querySelectorAll('[data-led]')) button.disabled = leds?.mode !== 'manual';
  for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed',String(button.dataset.mode === leds?.mode));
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
    socket.on('disconnect', () => { if (pending) say('Mất kết nối. Chưa xác nhận lệnh.'); clearPending(); leds = null; broker = false; render(); });
    socket.on('system:status', s => { broker = s.mqtt?.connected && s.mqtt?.subscribed; render(); });
    const sample = r => { if (!reading || Date.parse(r.receivedAt) >= Date.parse(reading.receivedAt)) reading = r; render(); };
    socket.on('sensor:latest',sample); socket.on('sensor:update',sample);
    socket.on('led:state', s => { leds = s; render(); });
    socket.on('led:result', r => { if (!pending || r.requestId !== pending.id) return; clearPending(); say(r.status === 'applied' ? 'ESP32 đã xác nhận lệnh.' : r.message || 'Lệnh chưa được xác nhận.'); render(); });
    form.hidden = true; el('dashboard').hidden = false; say(admin ? '' : 'Tài khoản chỉ xem.'); render(); socket.connect();
  } catch (e) { logout(e.message || 'Không thể đăng nhập.'); } finally { button.disabled = false; }
};
el('controls').onclick = e => {
  const b = e.target.closest('button'); render(); if (!b || b.disabled || el('controls').disabled) return;
  const cmd = b.dataset.mode ? {mode:b.dataset.mode} : {mode:'manual',[b.dataset.led]:!leds[b.dataset.led]};
  const req = pending = {id:undefined,timer:setTimeout(() => { clearPending(); say('Không nhận được xác nhận. Kiểm tra trạng thái đèn trước khi thử lại.'); render(); },10000)};
  render(); say('Đang chờ ESP32 xác nhận…'); socket.emit('led:command',cmd, ack => { if (pending === req) req.id = ack?.requestId; });
};
setInterval(() => { if (!el('dashboard').hidden) render(); },1000);