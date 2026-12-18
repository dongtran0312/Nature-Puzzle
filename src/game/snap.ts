import type { Vec } from './geometry';

/** SPEC §3.3: tâm mảnh cách vị trí đúng ≤ 35% cạnh mảnh VÀ góc xoay đúng. */
export const SNAP_DISTANCE_RATIO = 0.35;

/** Chuẩn hoá số lần xoay 90° về 0..3. */
export function normalizeQuarterTurns(turns: number): number {
  return ((Math.round(turns) % 4) + 4) % 4;
}

export function canSnap(params: {
  center: Vec;
  target: Vec;
  /** Cạnh mảnh — dùng cạnh ngắn của ô lưới. */
  pieceSide: number;
  quarterTurns: number;
}): boolean {
  'worklet';
  const dx = params.center.x - params.target.x;
  const dy = params.center.y - params.target.y;
  const maxDist = SNAP_DISTANCE_RATIO * params.pieceSide;
  const turns = ((Math.round(params.quarterTurns) % 4) + 4) % 4;
  return dx * dx + dy * dy <= maxDist * maxDist && turns === 0;
}
