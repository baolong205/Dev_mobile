// Tạo dữ liệu kho mẫu: ~30 sản phẩm có ảnh, hạn dùng, điều kiện bảo quản và lịch sử nhập/xuất 14 ngày.
//   node scripts/seedInventory.js
// Chạy lại an toàn: sản phẩm đã có (theo mã) chỉ được gắn ảnh nếu đang thiếu, không tạo trùng.
const mongoose = require('mongoose');
const { loadConfig } = require('../src/config/environment');
const Product = require('../src/models/Product');
const Movement = require('../src/models/StockMovement');

const DAY = 86400000;
const cold = { tempMin: 2, tempMax: 8 };
// [tên, mã, nhóm, đơn vị, giá, tồn cuối, tồn tối thiểu, hạn dùng (ngày tới, null = không), bảo quản, ảnh, bán/ngày tối đa]
const PRODUCTS = [
  ['Sữa tươi 1L', 'DEMO-SUA', 'Đồ uống', 'hộp', 32000, 10, 4, 3, cold, 'sua-tuoi.jpg', 4],
  ['Nước suối 500ml', 'DEMO-NUOC', 'Đồ uống', 'chai', 6000, 3, 10, null, null, 'nuoc-suoi.jpg', 8],
  ['Socola đen', 'DEMO-SOCOLA', 'Bánh kẹo', 'thanh', 45000, 18, 5, 120, { tempMax: 28, humidityMax: 70 }, 'socola.jpg', 3],
  ['Nước khoáng có ga 330ml', 'SP-KHOANG', 'Đồ uống', 'chai', 15000, 36, 12, 300, null, 'nuoc-khoang.jpg', 5],
  ['Nước cam ép 1L', 'SP-NCAM', 'Đồ uống', 'hộp', 42000, 9, 4, 5, cold, 'nuoc-cam.jpg', 3],
  ['Nước ngọt có ga lon 330ml', 'SP-SODA', 'Đồ uống', 'lon', 10000, 64, 24, 200, null, 'nuoc-ngot.jpg', 12],
  ['Cà phê hạt rang 500g', 'SP-CAPHE', 'Đồ uống', 'túi', 185000, 7, 3, 180, { humidityMax: 60 }, 'ca-phe.jpg', 2],
  ['Bia lon 330ml', 'SP-BIA', 'Đồ uống', 'lon', 17000, 0, 24, 160, { tempMax: 30 }, 'bia-lon.jpg', 14],
  ['Trà xanh đóng chai 455ml', 'SP-TRA', 'Đồ uống', 'chai', 11000, 42, 12, 150, null, 'tra-xanh.jpg', 7],
  ['Sữa chua dâu', 'SP-SUACHUA', 'Đồ uống', 'hũ', 8000, 22, 10, 2, cold, 'sua-chua.jpg', 6],
  ['Bánh quy bơ hộp 300g', 'SP-BANHQUY', 'Bánh kẹo', 'hộp', 68000, 12, 4, 240, { humidityMax: 65 }, 'banh-quy.jpg', 2],
  ['Bánh quy socola chip', 'SP-COOKIE', 'Bánh kẹo', 'gói', 35000, 3, 6, 90, { humidityMax: 65 }, 'banh-quy-socola.jpg', 3],
  ['Kẹo dẻo trái cây', 'SP-KEODEO', 'Bánh kẹo', 'gói', 22000, 28, 8, 200, { tempMax: 28 }, 'keo-deo.jpg', 4],
  ['Snack khoai tây 90g', 'SP-SNACK', 'Bánh kẹo', 'gói', 19000, 45, 15, 110, null, 'snack-khoai-tay.jpg', 9],
  ['Bánh mì baguette', 'SP-BANHMI', 'Thực phẩm tươi', 'ổ', 12000, 14, 10, 1, null, 'banh-mi.jpg', 10],
  ['Trứng gà (vỉ 10)', 'SP-TRUNG', 'Thực phẩm tươi', 'vỉ', 36000, 16, 6, 12, { tempMax: 25 }, 'trung-ga.jpg', 4],
  ['Chuối già', 'SP-CHUOI', 'Thực phẩm tươi', 'nải', 30000, 5, 4, 3, null, 'chuoi.jpg', 3],
  ['Táo đỏ (kg)', 'SP-TAO', 'Thực phẩm tươi', 'kg', 65000, 11, 5, 10, { tempMin: 2, tempMax: 10 }, 'tao-do.jpg', 3],
  ['Xà lách', 'SP-XALACH', 'Thực phẩm tươi', 'cây', 15000, 4, 5, -1, cold, 'xa-lach.jpg', 3],
  ['Phô mai lát 200g', 'SP-PHOMAI', 'Thực phẩm tươi', 'gói', 72000, 8, 3, 20, cold, 'pho-mai.jpg', 2],
  ['Xúc xích tươi 500g', 'SP-XUCXICH', 'Thực phẩm tươi', 'gói', 89000, 6, 3, 6, { tempMin: 0, tempMax: 4 }, 'xuc-xich.jpg', 2],
  ['Gạo thơm 5kg', 'SP-GAO', 'Đồ khô & gia vị', 'bao', 145000, 20, 6, 300, { humidityMax: 70 }, 'gao.jpg', 3],
  ['Mì gói (thùng 30)', 'SP-MIGOI', 'Đồ khô & gia vị', 'thùng', 115000, 2, 5, 150, null, 'mi-goi.jpg', 2],
  ['Dầu ăn 1L', 'SP-DAUAN', 'Đồ khô & gia vị', 'chai', 52000, 19, 6, 365, { tempMax: 35 }, 'dau-an.jpg', 3],
  ['Nước tương 500ml', 'SP-NUOCTUONG', 'Đồ khô & gia vị', 'chai', 24000, 25, 8, 400, null, 'nuoc-tuong.jpg', 3],
  ['Đường kính trắng 1kg', 'SP-DUONG', 'Đồ khô & gia vị', 'gói', 28000, 30, 8, null, { humidityMax: 65 }, 'duong.jpg', 4],
  ['Dầu gội 650ml', 'SP-DAUGOI', 'Hóa phẩm', 'chai', 135000, 9, 3, null, null, 'dau-goi.jpg', 2],
  ['Nước rửa chén 750ml', 'SP-RUACHEN', 'Hóa phẩm', 'chai', 38000, 21, 6, null, null, 'nuoc-rua-chen.jpg', 3],
  ['Giấy vệ sinh (lốc 10 cuộn)', 'SP-GIAYVS', 'Hóa phẩm', 'lốc', 79000, 13, 5, null, { humidityMax: 75 }, 'giay-ve-sinh.jpg', 3],
  ['Xà phòng cục 90g', 'SP-XAPHONG', 'Hóa phẩm', 'cục', 18000, 40, 10, null, null, 'xa-phong.jpg', 4],
  ['Kem đánh răng 180g', 'SP-KEMDR', 'Hóa phẩm', 'tuýp', 42000, 1, 6, 500, null, 'kem-danh-rang.jpg', 3],
];

// Số ngẫu nhiên có hạt giống để lần chạy nào cũng ra cùng lịch sử.
function random(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const hash = text => [...text].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

/** Lịch sử 14 ngày kết thúc đúng ở `target`, không lúc nào âm. */
function history(sku, target, min, maxSale, now) {
  const rnd = random(hash(sku));
  const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const restock = Math.max(min * 3, maxSale * 5, 12);
  const rows = [];
  let balance = 0, day = 14, hour = 0;
  // Mỗi phiếu muộn hơn phiếu trước (giờ làm việc 7h–20h giờ VN), nên số dư luôn đúng thứ tự thời gian.
  const push = (type, reason, quantity, note = '') => {
    if (quantity <= 0) return;
    hour = Math.min(13, hour + int(1, 3) * 0.5);
    const when = Math.min(now - (day ? 0 : 60000) - day * DAY - (now % DAY) + hour * 3600000 + int(0, 29) * 60000, now - 60000);
    balance += type === 'in' ? quantity : -quantity;
    rows.push({ type, reason, quantity, balance, createdAt: new Date(when), note });
  };
  push('in', 'purchase', restock, 'Nhập hàng đầu kỳ');
  for (day = 13; day >= 1; day--) {
    hour = 0;
    if (balance <= min * 1.5 && rnd() < 0.8) push('in', 'purchase', restock, 'Nhập bổ sung');
    for (let k = int(1, 3); k > 0; k--) if (rnd() < 0.7 && balance > 0) push('out', 'sale', Math.min(balance, int(1, maxSale)));
    if (rnd() < 0.05) push('in', 'return', 1, 'Khách đổi trả');
    if (rnd() < 0.04 && balance > 1) push('out', 'damaged', 1, 'Bao bì hư hỏng');
  }
  day = 0; hour = 0;
  if (balance < target) push('in', 'purchase', target - balance, 'Nhập hàng sáng nay');
  else if (balance > target) push('out', 'sale', balance - target);
  return rows;
}

async function main() {
  const config = loadConfig();
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  const now = Date.now();
  let created = 0, imaged = 0;
  try {
    for (const [name, sku, category, unit, price, quantity, minQuantity, expiryDays, storage, image, maxSale] of PRODUCTS) {
      const existing = await Product.findOne({ sku }).lean();
      if (existing) {
        if (!existing.image) { await Product.updateOne({ _id: existing._id }, { $set: { image } }); imaged++; }
        continue;
      }
      const rows = history(sku, quantity, minQuantity, maxSale, now);
      const firstAt = rows[0].createdAt;
      const product = await Product.create({ name, sku, category, unit, price, quantity, minQuantity, image,
        expiryDate: expiryDays == null ? null : new Date(now + expiryDays * DAY),
        storage: { tempMin: null, tempMax: null, humidityMax: null, ...storage } });
      await Product.collection.updateOne({ _id: product._id }, { $set: { createdAt: firstAt } });
      // Ghi thẳng qua driver để giữ nguyên createdAt trong quá khứ.
      await Movement.collection.insertMany(rows.map(row => ({ productId: product._id, productName: name, ...row,
        note: row.note || '', user: 'seed', updatedAt: row.createdAt })));
      created++;
    }
    console.log(`Đã tạo ${created} sản phẩm mới, gắn ảnh cho ${imaged} sản phẩm có sẵn. Tổng: ${await Product.estimatedDocumentCount()}.`);
  } finally { await mongoose.disconnect(); }
}

if (require.main === module) main().catch(error => { console.error('Không tạo được dữ liệu kho:', error.message); process.exitCode = 1; });
module.exports = { PRODUCTS, history };
