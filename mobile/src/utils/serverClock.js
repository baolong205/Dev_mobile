/**
 * Ước lượng độ lệch giữa đồng hồ điện thoại và máy chủ để so "dữ liệu cũ hay mới" cho đúng.
 * Mốc thời gian (receivedAt) do máy chủ ghi; nếu đồng hồ điện thoại lệch >10 s, app sẽ tưởng dữ liệu
 * luôn cũ và khóa điều khiển. Chỉ đưa vào đây bản tin trực tiếp vừa nhận (sensor:update), không dùng
 * dữ liệu tải lại (có thể đã cũ thật).
 * Mỗi mẫu = giờ máy chủ − giờ điện thoại lúc nhận = độ lệch thật − độ trễ mạng, nên lấy giá trị lớn
 * (ít trễ nhất) và chỉ giảm dần khi các mẫu sau nhỏ hơn (ví dụ đồng hồ máy chủ được chỉnh lại).
 */
export function createServerClock() {
  let offset = 0, samples = 0;
  return {
    observe(serverTime, localNow = Date.now()) {
      const sample = Date.parse(serverTime) - localNow;
      if (!Number.isFinite(sample)) return;
      if (samples === 0 || sample > offset) offset = sample;
      else offset += (sample - offset) * 0.05;
      samples++;
    },
    now(localNow = Date.now()) { return localNow + offset; },
    offset: () => offset,
  };
}
