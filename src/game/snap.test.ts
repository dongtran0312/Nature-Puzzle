import { canSnap, normalizeQuarterTurns } from './snap';

const target = { x: 100, y: 100 };

describe('canSnap', () => {
  it('đúng chỗ, đúng góc → hít', () => {
    expect(canSnap({ center: target, target, pieceSide: 100, quarterTurns: 0 })).toBe(true);
  });

  it('ngưỡng khoảng cách 35% cạnh mảnh', () => {
    expect(canSnap({ center: { x: 135, y: 100 }, target, pieceSide: 100, quarterTurns: 0 })).toBe(
      true,
    );
    expect(canSnap({ center: { x: 135.1, y: 100 }, target, pieceSide: 100, quarterTurns: 0 })).toBe(
      false,
    );
    expect(canSnap({ center: { x: 124, y: 124 }, target, pieceSide: 100, quarterTurns: 0 })).toBe(
      true,
    );
    expect(canSnap({ center: { x: 125, y: 125 }, target, pieceSide: 100, quarterTurns: 0 })).toBe(
      false,
    );
  });

  it('sai góc thì không hít dù đúng chỗ', () => {
    for (const turns of [1, 2, 3, -1, 5]) {
      expect(canSnap({ center: target, target, pieceSide: 100, quarterTurns: turns })).toBe(false);
    }
    expect(canSnap({ center: target, target, pieceSide: 100, quarterTurns: 4 })).toBe(true);
    expect(canSnap({ center: target, target, pieceSide: 100, quarterTurns: -4 })).toBe(true);
  });

  it('normalizeQuarterTurns', () => {
    expect([0, 1, 4, 5, -1, -4].map(normalizeQuarterTurns)).toEqual([0, 1, 0, 1, 3, 0]);
  });
});
