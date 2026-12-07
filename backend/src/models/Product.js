const mongoose = require('mongoose');
const nullableNumber = { type: Number, default: null };
// Sản phẩm trong kho. `storage` là điều kiện bảo quản; null = không giới hạn.
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  sku: { type: String, trim: true, maxlength: 40, default: null },
  category: { type: String, trim: true, maxlength: 40, default: '' },
  unit: { type: String, trim: true, maxlength: 16, default: 'cái' },
  price: { type: Number, min: 0, default: 0 },
  quantity: { type: Number, min: 0, default: 0 },
  minQuantity: { type: Number, min: 0, default: 0 },
  expiryDate: { type: Date, default: null },
  storage: { tempMin: nullableNumber, tempMax: nullableNumber, humidityMax: nullableNumber },
  note: { type: String, maxlength: 300, default: '' },
  // Tên file ảnh trong backend/media/products (phục vụ tại /media/products/<image>); null = chưa có ảnh.
  image: { type: String, maxlength: 80, default: null }
}, { timestamps: true, bufferCommands: false });
schema.index({ sku: 1 }, { unique: true, partialFilterExpression: { sku: { $type: 'string' } } });
schema.index({ name: 1 });
module.exports = mongoose.models.Product || mongoose.model('Product', schema);
