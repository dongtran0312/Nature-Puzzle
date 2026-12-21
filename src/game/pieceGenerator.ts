import { mulberry32, randRange, type Rng } from '@/core/seededRandom';

import type { PathData, Rect, Segment, Vec } from './geometry';
import { reversePath } from './geometry';

/**
 * Sinh hình dạng mảnh jigsaw từ seed (SPEC §3.2). Thuần TS, tái lập được trên mọi máy.
 * Toạ độ tính theo pixel của ảnh gốc (width × height).
 */

/** Kích thước tai so với cạnh ngắn của ô: 20–25% (SPEC §3.2). */
export const TAB_SIZE_MIN = 0.2;
export const TAB_SIZE_MAX = 0.25;
/** Tâm tai lệch ngẫu nhiên ±8% chiều dài cạnh. */
export const TAB_CENTER_JITTER = 0.08;

export type EdgeShape = {
  /** +1: tai lồi về phía pháp tuyến (xuống dưới / sang phải); -1: ngược lại. */
  sign: 1 | -1;
  /** Vị trí tâm tai theo tỉ lệ chiều dài cạnh, 0.42–0.58. */
  center: number;
  /** Kích thước tai theo tỉ lệ cạnh ngắn của ô, 0.20–0.25. */
  size: number;
};

export type PieceShape = {
  id: number;
  col: number;
  row: number;
  isEdge: boolean;
  /** Ô lưới của mảnh trong ảnh gốc. */
  cell: Rect;
  /** Khung bao gồm cả phần tai (= cell nới đều `margin` mỗi phía). */
  bounds: Rect;
  /** Đường viền khép kín, toạ độ ảnh gốc, chiều kim đồng hồ. */
  path: PathData;
};

export type PuzzleShape = {
  cols: number;
  rows: number;
  width: number;
  height: number;
  cellW: number;
  cellH: number;
  margin: number;
  /** hEdges[r][c]: cạnh ngang giữa hàng r-1 và r; null ở hàng 0 (viền). */
  hEdges: (EdgeShape | null)[][];
  /** vEdges[r][c]: cạnh dọc giữa cột c-1 và c; null ở cột 0 (viền). */
  vEdges: (EdgeShape | null)[][];
  pieces: PieceShape[];
};

export type PuzzleParams = {
  cols: number;
  rows: number;
  width: number;
  height: number;
  seed: number;
};

function randomEdge(rng: Rng): EdgeShape {
  return {
    sign: rng() < 0.5 ? 1 : -1,
    center: 0.5 + randRange(rng, -TAB_CENTER_JITTER, TAB_CENTER_JITTER),
    size: randRange(rng, TAB_SIZE_MIN, TAB_SIZE_MAX),
  };
}

/**
 * Hình tai trong hệ (u, v): u dọc cạnh (đơn vị = độ rộng tai, 0 = tâm), v theo pháp tuyến.
 * Cổ hẹp (±0.30) rồi phình đầu (±0.55), đỉnh ở v = 1. Tiếp tuyến liên tục giữa các đoạn.
 */
const TAB_CURVES: [number, number][][] = [
  [
    [-0.2, 0.25],
    [-0.55, 0.4],
    [-0.5, 0.7],
  ],
  [
    [-0.45, 1.0],
    [-0.2, 1.0],
    [0, 1.0],
  ],
  [
    [0.2, 1.0],
    [0.45, 1.0],
    [0.5, 0.7],
  ],
  [
    [0.55, 0.4],
    [0.2, 0.25],
    [0.3, 0],
  ],
];

/** Đường cạnh theo chiều chuẩn (trái→phải hoặc trên→xuống). */
function edgePath(
  start: Vec,
  dir: Vec,
  length: number,
  minSide: number,
  edge: EdgeShape | null,
): PathData {
  const end = { x: start.x + dir.x * length, y: start.y + dir.y * length };
  if (!edge) return { start, segments: [{ kind: 'L', to: end }] };
  // Pháp tuyến của chiều chuẩn: (1,0) → (0,1) (xuống); (0,1) → (1,0) (sang phải).
  const normal = { x: dir.y * edge.sign, y: dir.x * edge.sign };
  const a = edge.size * minSide;
  const c = edge.center * length;
  const map = (u: number, v: number): Vec => ({
    x: start.x + dir.x * (c + u * a) + normal.x * v * a,
    y: start.y + dir.y * (c + u * a) + normal.y * v * a,
  });
  const segments: Segment[] = [{ kind: 'L', to: map(-0.3, 0) }];
  for (const [c1, c2, to] of TAB_CURVES) {
    segments.push({
      kind: 'C',
      c1: map(c1[0], c1[1]),
      c2: map(c2[0], c2[1]),
      to: map(to[0], to[1]),
    });
  }
  segments.push({ kind: 'L', to: end });
  return { start, segments };
}

export function generatePuzzle({ cols, rows, width, height, seed }: PuzzleParams): PuzzleShape {
  if (cols < 1 || rows < 1) throw new Error('generatePuzzle: cols/rows must be >= 1');
  const rng = mulberry32(seed);
  const cellW = width / cols;
  const cellH = height / rows;
  const minSide = Math.min(cellW, cellH);
  const margin = TAB_SIZE_MAX * minSide;

  // Thứ tự sinh cố định (hàng ngang trước, rồi cạnh dọc) để kết quả tái lập.
  const hEdges: (EdgeShape | null)[][] = [];
  for (let r = 0; r < rows; r++) {
    hEdges.push([]);
    for (let c = 0; c < cols; c++) hEdges[r].push(r > 0 ? randomEdge(rng) : null);
  }
  const vEdges: (EdgeShape | null)[][] = [];
  for (let r = 0; r < rows; r++) {
    vEdges.push([]);
    for (let c = 0; c < cols; c++) vEdges[r].push(c > 0 ? randomEdge(rng) : null);
  }

  const pieces: PieceShape[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW;
      const y0 = r * cellH;
      const top = edgePath({ x: x0, y: y0 }, { x: 1, y: 0 }, cellW, minSide, hEdges[r][c]);
      const right = edgePath(
        { x: x0 + cellW, y: y0 },
        { x: 0, y: 1 },
        cellH,
        minSide,
        c < cols - 1 ? vEdges[r][c + 1] : null,
      );
      const bottom = reversePath(
        edgePath(
          { x: x0, y: y0 + cellH },
          { x: 1, y: 0 },
          cellW,
          minSide,
          r < rows - 1 ? hEdges[r + 1][c] : null,
        ),
      );
      const left = reversePath(
        edgePath({ x: x0, y: y0 }, { x: 0, y: 1 }, cellH, minSide, vEdges[r][c]),
      );
      pieces.push({
        id: r * cols + c,
        col: c,
        row: r,
        isEdge: r === 0 || c === 0 || r === rows - 1 || c === cols - 1,
        cell: { x: x0, y: y0, w: cellW, h: cellH },
        bounds: { x: x0 - margin, y: y0 - margin, w: cellW + 2 * margin, h: cellH + 2 * margin },
        path: {
          start: { x: x0, y: y0 },
          segments: [...top.segments, ...right.segments, ...bottom.segments, ...left.segments],
        },
      });
    }
  }

  return { cols, rows, width, height, cellW, cellH, margin, hEdges, vEdges, pieces };
}

/**
 * Các cạnh trong của bảng (không gồm viền), mỗi cạnh có tai lồi / rãnh lõm như mảnh ghép.
 * Dùng để vẽ nét lưới trên bảng theo đúng hình mảnh thay cho ô vuông (D-027).
 */
export function interiorEdgePaths(shape: PuzzleShape): PathData[] {
  const { cols, rows, cellW, cellH } = shape;
  const minSide = Math.min(cellW, cellH);
  const out: PathData[] = [];
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push(
        edgePath(
          { x: c * cellW, y: r * cellH },
          { x: 1, y: 0 },
          cellW,
          minSide,
          shape.hEdges[r][c],
        ),
      );
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      out.push(
        edgePath(
          { x: c * cellW, y: r * cellH },
          { x: 0, y: 1 },
          cellH,
          minSide,
          shape.vEdges[r][c],
        ),
      );
    }
  }
  return out;
}
