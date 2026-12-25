// 把网站文件复制到 www/，供 Capacitor 打包进 APK
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'www');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const items = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons'];
for (const item of items) {
  const src = path.join(root, item);
  if (!fs.existsSync(src)) {
    console.error('缺少文件：' + item);
    process.exit(1);
  }
  fs.cpSync(src, path.join(out, item), { recursive: true });
}
console.log('www 已生成：' + fs.readdirSync(out).join(', '));
