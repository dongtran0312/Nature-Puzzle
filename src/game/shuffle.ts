import { mulberry32, type Rng } from '@/core/seededRandom';

/** Fisher–Yates có seed: trả mảng mới, không sửa mảng gốc. */
export function seededShuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Seed của thứ tự khay & góc xoay: tách khỏi seed hình mảnh nhưng vẫn suy ra từ nó. */
export function layoutSeed(seed: number): number {
  return (seed ^ 0x9e3779b9) >>> 0;
}

export type InitialLayout = {
  /** Thứ tự id mảnh trong khay. */
  trayOrder: number[];
  /** Số lần xoay 90° ban đầu (0..3) của từng mảnh, theo id. */
  quarterTurns: number[];
};

/** SPEC §3.3.4: màn có xoay thì mảnh xuất hiện ở 0°/90°/180°/270°. */
export function initialLayout(pieceCount: number, seed: number, rotation: boolean): InitialLayout {
  const rng = mulberry32(layoutSeed(seed));
  const ids = Array.from({ length: pieceCount }, (_, i) => i);
  const trayOrder = seededShuffle(ids, rng);
  const quarterTurns = ids.map(() => (rotation ? Math.floor(rng() * 4) : 0));
  return { trayOrder, quarterTurns };
}
