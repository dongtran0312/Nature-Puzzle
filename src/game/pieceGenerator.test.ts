import { flattenPath, polygonArea, reversePath } from './geometry';
import { generatePuzzle, interiorEdgePaths, TAB_SIZE_MAX } from './pieceGenerator';

const W = 1536;
const H = 2048;

describe('generatePuzzle', () => {
  it.each([
    [3, 3],
    [6, 8],
    [8, 12],
  ])('lưới %ix%i có đủ mảnh, id liên tục', (cols, rows) => {
    const p = generatePuzzle({ cols, rows, width: W, height: H, seed: 1 });
    expect(p.pieces).toHaveLength(cols * rows);
    p.pieces.forEach((piece, i) => {
      expect(piece.id).toBe(i);
      expect(piece.col).toBe(i % cols);
      expect(piece.row).toBe(Math.floor(i / cols));
    });
  });

  it('cùng seed → cùng kết quả; khác seed → khác', () => {
    const a = generatePuzzle({ cols: 6, rows: 8, width: W, height: H, seed: 20261218 });
    const b = generatePuzzle({ cols: 6, rows: 8, width: W, height: H, seed: 20261218 });
    const c = generatePuzzle({ cols: 6, rows: 8, width: W, height: H, seed: 20261219 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
  });

  it('kích thước và độ lệch tâm tai nằm trong giới hạn SPEC', () => {
    const p = generatePuzzle({ cols: 8, rows: 12, width: W, height: H, seed: 7 });
    const edges = [...p.hEdges.flat(), ...p.vEdges.flat()].filter((e) => e !== null);
    expect(edges).toHaveLength(8 * 11 + 7 * 12);
    for (const e of edges) {
      expect(e!.size).toBeGreaterThanOrEqual(0.2);
      expect(e!.size).toBeLessThanOrEqual(0.25);
      expect(Math.abs(e!.center - 0.5)).toBeLessThanOrEqual(0.08);
    }
    const signs = new Set(edges.map((e) => e!.sign));
    expect(signs).toEqual(new Set([1, -1]));
  });

  it('các mảnh khít nhau: tổng diện tích = diện tích ảnh (tai và lõm triệt tiêu)', () => {
    for (const [cols, rows] of [
      [3, 3],
      [6, 8],
      [8, 12],
    ]) {
      const p = generatePuzzle({ cols, rows, width: W, height: H, seed: cols * 100 + rows });
      const total = p.pieces.reduce((s, piece) => s + polygonArea(flattenPath(piece.path, 64)), 0);
      expect(Math.abs(total - W * H) / (W * H)).toBeLessThan(1e-6);
      for (const piece of p.pieces) {
        // Mỗi mảnh có diện tích dương (chiều kim đồng hồ trong hệ y hướng xuống).
        expect(polygonArea(flattenPath(piece.path))).toBeGreaterThan(0);
      }
    }
  });

  it('cạnh chung của hai mảnh kề nhau trùng khớp tuyệt đối (một bên lồi, một bên lõm)', () => {
    const p = generatePuzzle({ cols: 4, rows: 5, width: W, height: H, seed: 99 });
    // Mỗi mảnh: 4 cạnh; cạnh có tai = 1 L + 4 C + 1 L = 6 đoạn, cạnh phẳng = 1 đoạn.
    const sidesOf = (id: number) => {
      const piece = p.pieces[id];
      const segs = piece.path.segments;
      const sides: { start: { x: number; y: number }; segments: typeof segs }[] = [];
      let start = piece.path.start;
      let i = 0;
      const corners = [
        { x: piece.cell.x + piece.cell.w, y: piece.cell.y },
        { x: piece.cell.x + piece.cell.w, y: piece.cell.y + piece.cell.h },
        { x: piece.cell.x, y: piece.cell.y + piece.cell.h },
        { x: piece.cell.x, y: piece.cell.y },
      ];
      for (const corner of corners) {
        const part: typeof segs = [];
        while (i < segs.length) {
          const s = segs[i++];
          part.push(s);
          if (Math.abs(s.to.x - corner.x) < 1e-9 && Math.abs(s.to.y - corner.y) < 1e-9) break;
        }
        sides.push({ start, segments: part });
        start = corner;
      }
      return sides; // [top, right, bottom, left]
    };
    for (let r = 0; r < p.rows; r++) {
      for (let c = 0; c < p.cols - 1; c++) {
        const a = sidesOf(r * p.cols + c)[1];
        const b = sidesOf(r * p.cols + c + 1)[3];
        expect(reversePath(b)).toEqual(a);
        expect(a.segments.length).toBe(6);
      }
    }
    for (let r = 0; r < p.rows - 1; r++) {
      for (let c = 0; c < p.cols; c++) {
        const a = sidesOf(r * p.cols + c)[2];
        const b = sidesOf((r + 1) * p.cols + c)[0];
        expect(reversePath(b)).toEqual(a);
      }
    }
  });

  it('viền ngoài phẳng; khung bao chứa trọn hình mảnh', () => {
    const p = generatePuzzle({ cols: 5, rows: 7, width: W, height: H, seed: 3 });
    const eps = 1e-6;
    for (const piece of p.pieces) {
      const pts = flattenPath(piece.path, 32);
      for (const pt of pts) {
        expect(pt.x).toBeGreaterThanOrEqual(-eps);
        expect(pt.y).toBeGreaterThanOrEqual(-eps);
        expect(pt.x).toBeLessThanOrEqual(W + eps);
        expect(pt.y).toBeLessThanOrEqual(H + eps);
        expect(pt.x).toBeGreaterThanOrEqual(piece.bounds.x - eps);
        expect(pt.y).toBeGreaterThanOrEqual(piece.bounds.y - eps);
        expect(pt.x).toBeLessThanOrEqual(piece.bounds.x + piece.bounds.w + eps);
        expect(pt.y).toBeLessThanOrEqual(piece.bounds.y + piece.bounds.h + eps);
      }
      if (piece.row === 0) {
        const topPts = pts.filter((q) => q.y < piece.cell.y + 1);
        expect(topPts.every((q) => Math.abs(q.y) < eps || q.y > 0)).toBe(true);
      }
      expect(piece.isEdge).toBe(
        piece.row === 0 || piece.col === 0 || piece.row === p.rows - 1 || piece.col === p.cols - 1,
      );
    }
    expect(p.margin).toBeCloseTo(TAB_SIZE_MAX * Math.min(p.cellW, p.cellH));
  });
});

describe('interiorEdgePaths', () => {
  it('đủ cạnh trong, mỗi cạnh có tai (đường cong)', () => {
    const shape = generatePuzzle({ cols: 3, rows: 4, width: 300, height: 400, seed: 7 });
    const edges = interiorEdgePaths(shape);
    expect(edges).toHaveLength(3 * 3 + 4 * 2);
    for (const e of edges) expect(e.segments.some((s) => s.kind === 'C')).toBe(true);
  });
});
