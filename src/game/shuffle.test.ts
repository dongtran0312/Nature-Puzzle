import { mulberry32 } from '@/core/seededRandom';

import { initialLayout, seededShuffle } from './shuffle';

describe('shuffle', () => {
  it('seededShuffle là hoán vị, tái lập, không sửa mảng gốc', () => {
    const src = Array.from({ length: 96 }, (_, i) => i);
    const a = seededShuffle(src, mulberry32(5));
    const b = seededShuffle(src, mulberry32(5));
    expect(a).toEqual(b);
    expect([...a].sort((x, y) => x - y)).toEqual(src);
    expect(a).not.toEqual(src);
    expect(src[0]).toBe(0);
  });

  it('initialLayout: không xoay → toàn 0; có xoay → đủ 4 góc', () => {
    expect(initialLayout(48, 1, false).quarterTurns.every((t) => t === 0)).toBe(true);
    const rot = initialLayout(96, 1, true).quarterTurns;
    expect(new Set(rot)).toEqual(new Set([0, 1, 2, 3]));
    expect(initialLayout(96, 1, true)).toEqual(initialLayout(96, 1, true));
  });
});
