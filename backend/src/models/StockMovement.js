const mongoose = require('mongoose');
// Phiếu nhập/xuất kho. Giữ tên sản phẩm tại thời điểm ghi để lịch sử vẫn đọc được khi sản phẩm bị xóa.
const schema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, required: true },
  productName: { type: String, required: true },
  type: { type: String, enum: ['in', 'out'], required: true },
  reason: { type: String, enum: ['purchase', 'return', 'sale', 'damaged', 'expired', 'adjust'], required: true },
  quantity: { type: Number, required: true, min: 1 },
  balance: { type: Number, required: true, min: 0 },
  note: { type: String, maxlength: 300, default: '' },
  user: { type: String, default: null }
}, { timestamps: true, bufferCommands: false });
schema.index({ createdAt: -1, _id: -1 });
schema.index({ productId: 1, createdAt: -1 });
module.exports = mongoose.models.StockMovement || mongoose.model('StockMovement', schema);
