/**
 * RNG có seed — mulberry32 (SPEC §7.3). Thuần TS, cho kết quả giống nhau trên mọi máy.
 * Không dùng Math.random() cho dữ liệu cần tái lập (hình mảnh, thứ tự xáo).
 */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Số thực trong [min, max). */
export function randRange(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** Số nguyên trong [min, max] (bao gồm hai đầu). */
export function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}
