const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const { IMAGE_NAME } = require('../services/inventoryService');
// Quyền ghi (LAN, admin, rate limit) được kiểm tra chung trong app.js.
function createInventoryRoutes(inventory) {
  const router = express.Router();
  const handle = fn => async (req, res, next) => {
    try { res.json({ success: true, ...(await fn(req)) }); } catch (error) { next(error); }
  };
  const user = req => req.user?.username || null;
  router.get('/products', handle(async req => inventory.list(req.query)));
  router.get('/summary', handle(async () => ({ data: await inventory.summary() })));
  // Ảnh có sẵn để chọn cho sản phẩm (file trong backend/media/products).
  router.get('/images', handle(async () => {
    const dir = path.join(__dirname, '..', '..', 'media', 'products');
    const names = await fs.readdir(dir).catch(() => []);
    return { data: names.filter(name => IMAGE_NAME.test(name)).sort() };
  }));
  router.get('/movements', handle(async req => ({ data: await inventory.movements(req.query) })));
  router.get('/products/:id', handle(async req => ({ data: await inventory.get(req.params.id) })));
  router.post('/products', handle(async req => ({ data: await inventory.create(req.body, user(req)) })));
  router.patch('/products/:id', handle(async req => ({ data: await inventory.update(req.params.id, req.body) })));
  router.delete('/products/:id', handle(async req => ({ data: await inventory.remove(req.params.id) })));
  router.post('/products/:id/movements', handle(async req => ({ data: await inventory.move(req.params.id, req.body, user(req)) })));
  return router;
}
module.exports = { createInventoryRoutes };
