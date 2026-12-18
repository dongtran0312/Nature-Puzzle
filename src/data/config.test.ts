import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import levels from '../../assets/config/levels.json';
import themes from '../../assets/config/themes.json';

const ROOT = join(__dirname, '..', '..');

describe('cấu hình (SPEC §12)', () => {
  it('đủ 50 màn, 10 chủ đề, id liên tục', () => {
    expect(levels.levels).toHaveLength(50);
    expect(themes.themes).toHaveLength(10);
    levels.levels.forEach((l, i) => expect(l.id).toBe(i + 1));
    themes.themes.forEach((t, i) => expect(t.order).toBe(i + 1));
  });

  it('số mảnh khớp bảng 4.2, đi từ 9 đến 96', () => {
    expect(levels.levels[0].cols * levels.levels[0].rows).toBe(9);
    expect(levels.levels[49].cols * levels.levels[49].rows).toBe(96);
    // Chép thẳng từ bảng SPEC §4.2 (kiểm tra độc lập với script sinh).
    const grids = [
      '3x3 3x4 4x4 4x5 5x5',
      '4x4 4x5 4x6 5x6 5x7',
      '4x5 4x6 5x6 5x7 6x7',
      '4x6 5x6 5x7 6x7 6x8',
      '5x6 5x7 6x7 6x8 6x9',
      '5x7 6x7 6x8 6x9 7x9',
      '6x7 6x8 6x9 7x9 7x10',
      '6x8 6x9 7x9 7x10 8x10',
      '6x9 7x9 7x10 8x10 8x11',
      '7x9 7x10 8x10 8x11 8x12',
    ]
      .join(' ')
      .split(' ');
    const ids = [
      'forest',
      'river',
      'mountain',
      'sea',
      'waterfall',
      'flowers',
      'desert',
      'snow',
      'cave',
      'aurora',
    ];
    levels.levels.forEach((l, i) => {
      expect(`${l.cols}x${l.rows}`).toBe(grids[i]);
      expect(l.themeId).toBe(ids[Math.floor(i / 5)]);
      const t = Math.floor(i / 5) + 1;
      const k = (i % 5) + 1;
      expect(l.rotation).toBe(t >= 7 || (t >= 4 && k >= 4));
      expect(l.previewLimit).toBe([-1, -1, -1, 3, 3, 2, 2, 1, 1, 1][t - 1]);
      expect(l.ghostOpacity).toBe([0.35, 0.25, 0.15, 0, 0, 0, 0, 0, 0, 0][t - 1]);
      expect(l.timeLimitSec === 0).toBe(t <= 2);
    });
  });

  it('JSON trùng với kết quả script sinh (không sửa tay)', () => {
    expect(levels.schemaVersion).toBe(1);
    const sea1 = levels.levels[15];
    expect(sea1).toMatchObject({
      id: 16,
      seed: 16016,
      timeLimitSec: 270,
      previewLimit: 3,
      ghostOpacity: 0,
    });
    expect(levels.levels[49].timeLimitSec).toBe(810);
  });

  it('mọi đường dẫn ảnh tồn tại, ảnh WebP dưới 600 KB', () => {
    const paths = [...levels.levels.map((l) => l.image), ...themes.themes.map((t) => t.cover)];
    for (let i = 1; i <= 14; i++) paths.push(`images/daily_fallback/${i}.webp`);
    for (const p of paths) {
      const file = join(ROOT, 'assets', p);
      expect(existsSync(file)).toBe(true);
      const buf = readFileSync(file);
      expect(buf.subarray(8, 12).toString()).toBe('WEBP');
      expect(buf.length).toBeLessThan(600 * 1024);
    }
  });
});
