'use strict';
// Các thẻ bổ sung của Trang chủ: sức khỏe hệ thống, tổng hợp 24 giờ, diễn biến realtime, cảnh báo gần đây.
// Dùng `session` (store.js) cho token và các sự kiện smartstore:* do store.js phát ra.
(() => {
  const $ = id => document.getElementById(id);
  const TREND_SIZE = 60, STALE_MS = 10000, SUMMARY_MS = 60000;
  let status = null, trend = [], historyLoaded = false, summaryTimer = null, ticket = 0;

  // Không xét #dashboard: lúc đăng nhập, tab Trang chủ được mở ngay trước khi dashboard hiện ra.
  const homeVisible = () => !!session && !document.querySelector('[data-panel="home"]').hidden;
  const num = (v, digits = 1) => Number.isFinite(v) ? v.toLocaleString('vi-VN', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—';

  async function get(path, signal) {
    const res = await fetch(path, { headers: { Authorization: `Bearer ${session.token}` }, cache: 'no-store', signal });
    if (res.status === 401) { logout('Phiên hết hạn. Hãy đăng nhập lại.'); throw Error('401'); }
    if (!res.ok) throw Error(`HTTP ${res.status}`);
    return (await res.json()).data;
  }

  /* ---------- Sức khỏe hệ thống ---------- */
  function health() {
    const reading = window.smartStore?.lastReading?.() ?? null;
    const fresh = reading && Date.now() - Date.parse(reading.receivedAt) < STALE_MS;
    const connected = window.smartStore?.connected?.();
    const nodes = [
      ['ESP32', !reading ? ['gray', 'Chưa có số đo'] : fresh ? ['ok', 'Đang gửi'] : ['warn', 'Mất tín hiệu']],
      ['MQTT', !status ? ['gray', 'Chưa rõ'] : !status.mqtt?.connected ? ['bad', 'Mất kết nối'] : !status.mqtt?.subscribed ? ['warn', 'Chưa đăng ký'] : ['ok', 'Đã kết nối']],
      ['Backend', connected ? ['ok', 'Realtime'] : ['bad', 'Không phản hồi']],
      ['MongoDB', !status ? ['gray', 'Chưa rõ'] : status.mongodb?.connected ? ['ok', 'Đang lưu'] : ['bad', 'Mất kết nối']],
    ];
    const list = $('health');
    list.replaceChildren(...nodes.map(([label, [tone, text]]) => {
      const li = document.createElement('li'); li.className = 'list-group-item'; li.dataset.tone = tone;
      const b = document.createElement('b'); b.textContent = label;
      const small = document.createElement('small'); small.textContent = text;
      li.append(b, small); return li;
    }));
    const ok = nodes.filter(([, [tone]]) => tone === 'ok').length;
    const pill = $('health-count'); pill.textContent = `${ok}/${nodes.length} hoạt động`; pill.className = `badge ${ok === nodes.length ? 'bg-green-lt' : 'bg-orange-lt'}`;
  }

  /* ---------- Diễn biến realtime ---------- */
  function spark(svg, key, color) {
    const ns = 'http://www.w3.org/2000/svg', W = 400, H = 120;
    const points = trend.filter(r => Number.isFinite(r[key]));
    svg.replaceChildren();
    if (points.length < 2) return;
    const values = points.map(r => r[key]);
    const min = Math.min(...values), max = Math.max(...values), pad = Math.max((max - min) * 0.15, key === 'humidity' ? 1 : 0.3);
    const lo = min - pad, hi = max + pad;
    const t0 = Date.parse(points[0].receivedAt), dt = Date.parse(points.at(-1).receivedAt) - t0 || 1;
    const xy = points.map(r => [((Date.parse(r.receivedAt) - t0) / dt) * W, H - ((r[key] - lo) / (hi - lo)) * H]);
    const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const id = `grad-${key}`;
    svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>`;
    for (const y of [30, 60, 90]) {
      const g = document.createElementNS(ns, 'line'); Object.entries({ x1: 0, x2: W, y1: y, y2: y, class: 'grid' }).forEach(([k, v]) => g.setAttribute(k, v)); svg.append(g);
    }
    const area = document.createElementNS(ns, 'path'); area.setAttribute('d', `${line} L${W} ${H} L0 ${H} Z`); area.setAttribute('fill', `url(#${id})`);
    const path = document.createElementNS(ns, 'path'); path.setAttribute('d', line); path.setAttribute('class', 'line'); path.setAttribute('stroke', color);
    const [lx, ly] = xy.at(-1);
    const dot = document.createElementNS(ns, 'circle'); Object.entries({ cx: lx, cy: ly, r: 4.5, class: 'dot', stroke: color }).forEach(([k, v]) => dot.setAttribute(k, v));
    svg.append(area, path, dot);
    svg.setAttribute('aria-label', `${key === 'temperature' ? 'Nhiệt độ' : 'Độ ẩm'}: thấp nhất ${num(min)}, cao nhất ${num(max)}`);
  }
  function drawTrend() {
    const last = trend.at(-1);
    $('trend-temp').textContent = last ? `${num(last.temperature)} °C` : '—';
    $('trend-hum').textContent = last ? `${num(last.humidity)} %` : '—';
    spark($('trend-temperature'), 'temperature', '#ef6b4a');
    spark($('trend-humidity'), 'humidity', '#4a7bef');
    const fresh = last && Date.now() - Date.parse(last.receivedAt) < STALE_MS;
    const pill = $('trend-live'); pill.className = `badge live ${fresh ? 'bg-green-lt' : 'bg-orange-lt'}`; pill.dataset.tone = fresh ? 'ok' : 'warn'; pill.textContent = fresh ? 'Trực tiếp' : 'Chờ dữ liệu';
  }
  function addReading(r) {
    if (!r || !Number.isFinite(Date.parse(r.receivedAt))) return;
    if (trend.length && Date.parse(r.receivedAt) <= Date.parse(trend.at(-1).receivedAt)) return;
    trend.push(r); if (trend.length > TREND_SIZE) trend = trend.slice(-TREND_SIZE);
    if (homeVisible()) drawTrend();
  }

  /* ---------- 24 giờ qua + cảnh báo gần đây ---------- */
  async function loadSummary() {
    if (!homeVisible()) return;
    const mine = ++ticket;
    const to = new Date(), from = new Date(to - 86400000);
    const q = `from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`;
    const [report, alerts, history] = await Promise.allSettled([
      get(`/api/sensors/report?${q}`),
      fetch('/api/alerts?limit=5', { headers: { Authorization: `Bearer ${session.token}` }, cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(Error())),
      historyLoaded ? Promise.resolve(null) : fetch(`/api/sensors/history?limit=${TREND_SIZE}&page=1`, { headers: { Authorization: `Bearer ${session.token}` }, cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(Error())),
    ]);
    if (mine !== ticket || !session) return;
    if (report.status === 'fulfilled') {
      const d = report.value;
      $('day-total').textContent = d.total.toLocaleString('vi-VN');
      $('day-temp').textContent = d.temperature.count ? `${num(d.temperature.min)}–${num(d.temperature.max)} °C` : '—';
      $('day-motion').textContent = String(d.motionEvents);
      $('day-alerts').textContent = String(d.alerts.total);
      $('day-alerts').dataset.tone = d.alerts.active ? 'bad' : '';
      $('day-note').textContent = `Trung bình ${num(d.temperature.average)} °C · độ ẩm ${num(d.humidity.average)} % · cập nhật ${to.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
    } else $('day-note').textContent = 'Chưa tải được tổng hợp 24 giờ.';
    if (alerts.status === 'fulfilled') {
      const rows = alerts.value.data || [], box = $('recent-alerts');
      if (!rows.length) { const p = document.createElement('div'); p.className = 'list-group-item text-secondary'; p.textContent = 'Chưa có cảnh báo nào. Cửa hàng đang ổn định.'; box.replaceChildren(p); }
      else box.replaceChildren(...rows.map(a => {
        const div = document.createElement('div'); div.className = 'list-group-item alert-row'; div.dataset.tone = a.status === 'ACTIVE' ? (a.severity === 'critical' ? 'bad' : 'warn') : 'done';
        const text = document.createElement('div'); const b = document.createElement('b'); b.textContent = a.message;
        const small = document.createElement('small'); small.textContent = `${a.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã kết thúc'} · ${new Date(a.startedAt).toLocaleString('vi-VN')}`;
        text.append(b, small); div.append(text); return div;
      }));
    }
    if (history.status === 'fulfilled' && history.value) {
      historyLoaded = true;
      const rows = history.value.data.slice().reverse();
      const latest = trend.slice(); trend = [];
      [...rows, ...latest].sort((a, b) => Date.parse(a.receivedAt) - Date.parse(b.receivedAt)).forEach(addReading);
      drawTrend();
    }
  }

  function startHome() {
    health(); drawTrend(); loadSummary();
    clearInterval(summaryTimer); summaryTimer = setInterval(() => { if (homeVisible()) loadSummary(); else clearInterval(summaryTimer); }, SUMMARY_MS);
  }

  window.addEventListener('smartstore:status', e => { status = e.detail; health(); });
  window.addEventListener('smartstore:reading', e => addReading(e.detail));
  window.addEventListener('smartstore:home', startHome);
  // Đồng hồ + đánh giá lại "mất tín hiệu" mỗi giây; xóa dữ liệu khi đăng xuất.
  setInterval(() => {
    $('clock').textContent = new Date().toLocaleString('vi-VN', { weekday: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    if (!session) { if (trend.length || status) { trend = []; status = null; historyLoaded = false; ticket++; } return; }
    if (homeVisible()) { health(); drawTrend(); }
  }, 1000);
})();
