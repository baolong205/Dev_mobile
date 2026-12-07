// Tải ảnh trong scripts/mediaManifest.js về backend/media (bỏ qua file đã có), rộng 640 px.
//   node scripts/fetchImages.js            tải ảnh còn thiếu
//   node scripts/fetchImages.js --list     chỉ in danh sách, không tải
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('./mediaManifest');

const ROOT = path.join(__dirname, '..', 'media');
const source = id => `https://unsplash.com/photos/${id}`;

async function download(item) {
  const target = path.join(ROOT, item.file);
  if (fs.existsSync(target)) return 'có sẵn';
  const response = await fetch(`https://images.unsplash.com/photo-${item.photo}?w=640&q=75&fm=jpg&fit=crop`, { redirect: 'follow', signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const type = response.headers.get('content-type') || '';
  if (!type.startsWith('image/')) throw new Error(`không phải ảnh (${type})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > 2 * 1024 * 1024) throw new Error('ảnh quá lớn');
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, bytes);
  return `${Math.round(bytes.length / 1024)} KB`;
}

async function main() {
  if (process.argv.includes('--list')) {
    for (const item of manifest) console.log(`${item.file.padEnd(30)} ${source(item.id)}  ${item.title}`);
    return;
  }
  let failed = 0;
  for (const item of manifest) {
    try { console.log(`${item.file}: ${await download(item)}`); } catch (error) { failed++; console.error(`${item.file}: lỗi — ${error.message}`); }
  }
  const credits = ['# Nguồn ảnh', '', 'Ảnh từ Unsplash, dùng theo Giấy phép Unsplash (https://unsplash.com/license).', '',
    ...manifest.map(item => `- \`${item.file}\` — ${item.title}: ${source(item.id)}`), ''];
  fs.mkdirSync(ROOT, { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'CREDITS.md'), credits.join('\n'));
  if (failed) process.exitCode = 1;
}
main();
