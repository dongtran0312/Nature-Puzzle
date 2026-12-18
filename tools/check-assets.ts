/**
 * Kiểm tra assets theo SPEC §9.1, §10. Chạy: `npm run check:assets`. Thoát mã 1 nếu có lỗi.
 * - Ảnh màn chơi & daily dự phòng: WebP 1536×2048 (3:4), < 600 KB.
 * - Nhạc nền: OGG < 1,5 MB; hiệu ứng: OGG tồn tại.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(dirname(new URL(import.meta.url).pathname), '..');
const assets = join(root, 'assets');
const errors: string[] = [];

function webpSize(buf: Buffer): { w: number; h: number } | null {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP')
    return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ')
    return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  if (chunk === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') return { w: buf.readUIntLE(24, 3) + 1, h: buf.readUIntLE(27, 3) + 1 };
  return null;
}

function checkImage(rel: string, w: number, h: number, maxKb: number) {
  const file = join(assets, rel);
  if (!existsSync(file)) return errors.push(`thiếu ảnh: ${rel}`);
  const buf = readFileSync(file);
  const size = webpSize(buf);
  if (!size) return errors.push(`không phải WebP: ${rel}`);
  if (size.w !== w || size.h !== h) errors.push(`${rel}: ${size.w}×${size.h}, cần ${w}×${h}`);
  if (buf.length > maxKb * 1024)
    errors.push(`${rel}: ${(buf.length / 1024).toFixed(0)} KB > ${maxKb} KB`);
}

function checkFile(rel: string, maxKb: number) {
  const file = join(assets, rel);
  if (!existsSync(file)) return errors.push(`thiếu file: ${rel}`);
  const kb = statSync(file).size / 1024;
  if (kb > maxKb) errors.push(`${rel}: ${kb.toFixed(0)} KB > ${maxKb} KB`);
  if (rel.endsWith('.ogg') && readFileSync(file).toString('ascii', 0, 4) !== 'OggS')
    errors.push(`không phải OGG: ${rel}`);
}

const levels = JSON.parse(readFileSync(join(assets, 'config/levels.json'), 'utf8')).levels as {
  image: string;
}[];
const themes = JSON.parse(readFileSync(join(assets, 'config/themes.json'), 'utf8')).themes as {
  cover: string;
  music: string;
}[];

for (const l of levels) checkImage(l.image, 1536, 2048, 600);
for (let i = 1; i <= 14; i++) checkImage(`images/daily_fallback/${i}.webp`, 1536, 2048, 600);
for (const t of themes) {
  checkImage(t.cover, 600, 800, 300);
  checkFile(t.music, 1536);
}
checkFile('audio/music/menu.ogg', 1536);
for (const s of [
  'pickup',
  'snap',
  'drop',
  'rotate',
  'preview',
  'tick',
  'win',
  'lose',
  'unlock',
  'button',
]) {
  checkFile(`audio/sfx/${s}.ogg`, 300);
}

if (errors.length) {
  console.error(`✖ ${errors.length} lỗi assets:\n  ` + errors.join('\n  '));
  process.exit(1);
}
console.log(`✔ assets OK (${levels.length} màn, ${themes.length} chủ đề)`);
