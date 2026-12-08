// Build bản web của app vào backend/web-app; backend phục vụ nó ở trang chủ (Render dùng luôn bản này).
//   npm run build:web
// EXPO_PUBLIC_API_URL=same-origin: trang web gọi API ngay trên máy chủ đang phục vụ nó.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, '..', 'backend', 'web-app');
const result = spawnSync('npx', ['expo', 'export', '--platform', 'web', '--clear', '--output-dir', out], {
  cwd: root, stdio: 'inherit', shell: process.platform === 'win32',
  env: { ...process.env, EXPO_PUBLIC_API_URL: 'same-origin' },
});
process.exit(result.status ?? 1);
