import { mulberry32, randInt, randRange } from './seededRandom';

describe('mulberry32', () => {
  it('cùng seed cho cùng dãy số', () => {
    const a = mulberry32(20261218);
    const b = mulberry32(20261218);
    for (let i = 0; i < 1000; i++) expect(a()).toBe(b());
  });

  it('khác seed cho dãy khác', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const same = Array.from({ length: 20 }, () => a() === b()).filter(Boolean).length;
    expect(same).toBeLessThan(2);
  });

  it('giá trị cố định (chống vô tình đổi thuật toán)', () => {
    const r = mulberry32(42);
    expect([r(), r(), r()].map((v) => v.toFixed(10))).toEqual([
      '0.6011037519',
      '0.4482905590',
      '0.8524657935',
    ]);
  });

  it('nằm trong [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('randInt bao gồm hai đầu, randRange trong khoảng', () => {
    const r = mulberry32(99);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      seen.add(randInt(r, 0, 3));
      const x = randRange(r, -0.08, 0.08);
      expect(x).toBeGreaterThanOrEqual(-0.08);
      expect(x).toBeLessThan(0.08);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });
});
