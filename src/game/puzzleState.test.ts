import { generatePuzzle } from './pieceGenerator';
import {
  applyLayout,
  beginDrag,
  boardToScreenX,
  boardToScreenY,
  createPuzzleState,
  DROP_FLOAT,
  DROP_LOCK,
  DROP_TRAY,
  endDrag,
  forceLock,
  hitTest,
  isSolved,
  moveDrag,
  rotatePiece,
  serializePieces,
  setEdgeOnly,
  STATE_FLOAT,
  STATE_LOCKED,
  STATE_TRAY,
  step,
  traySlotCenterX,
  trayCenterY,
  zoomAround,
} from './puzzleState';
import { initialLayout } from './shuffle';

function setup(cols = 3, rows = 4, rotation = false) {
  const shape = generatePuzzle({ cols, rows, width: 1536, height: 2048, seed: 42 });
  const layout = initialLayout(cols * rows, 42, rotation);
  const s = createPuzzleState(shape, { rotation, ...layout });
  applyLayout(s, 400, 700, 160);
  return s;
}

/** Kéo mảnh `id` từ khay tới toạ độ board (X, Y). */
function dragFromTrayTo(s: ReturnType<typeof setup>, id: number, X: number, Y: number) {
  const x = traySlotCenterX(s, s.slot[id]);
  const y = trayCenterY(s);
  expect(hitTest(s, x, y)).toBe(id);
  beginDrag(s, id, x, y);
  moveDrag(s, boardToScreenX(s, X), boardToScreenY(s, Y));
  return endDrag(s);
}

const target = (s: ReturnType<typeof setup>, id: number) => ({
  X: (id % s.cols) * s.cellW + s.cellW / 2,
  Y: Math.floor(id / s.cols) * s.cellH + s.cellH / 2,
});

describe('puzzleState', () => {
  it('ban đầu mọi mảnh ở khay theo thứ tự xáo', () => {
    const s = setup();
    expect(s.state.every((st) => st === STATE_TRAY)).toBe(true);
    s.trayOrder.forEach((id, k) => expect(s.slot[id]).toBe(k));
    expect(s.boardY + s.viewH).toBeLessThanOrEqual(s.trayY);
    expect(s.viewW / s.viewH).toBeCloseTo(3 / 4);
  });

  it('thả gần đúng chỗ → khoá; animation tiến về đích', () => {
    const s = setup();
    const id = s.trayOrder[0];
    const t = target(s, id);
    const r = dragFromTrayTo(s, id, t.X + s.cellW * 0.2, t.Y);
    expect(r).toBe(DROP_LOCK);
    expect(s.state[id]).toBe(STATE_LOCKED);
    expect(s.locked).toBe(1);
    for (let i = 0; i < 20; i++) step(s, 16);
    expect(s.dx[id]).toBeCloseTo(t.X, 1);
    // mảnh đã khoá không nhặt được
    expect(hitTest(s, boardToScreenX(s, t.X), boardToScreenY(s, t.Y))).toBe(-1);
  });

  it('thả sai chỗ trên bảng → mảnh nổi, nhặt lại được', () => {
    const s = setup();
    const id = s.trayOrder[1];
    const other = target(s, (id + 1) % s.n);
    expect(dragFromTrayTo(s, id, other.X, other.Y)).toBe(DROP_FLOAT);
    expect(s.state[id]).toBe(STATE_FLOAT);
    expect(s.slot[id]).toBe(-1);
    expect(hitTest(s, boardToScreenX(s, other.X), boardToScreenY(s, other.Y))).toBe(id);
  });

  it('thả ra ngoài bảng → về khay', () => {
    const s = setup();
    const id = s.trayOrder[2];
    const x = traySlotCenterX(s, s.slot[id]);
    beginDrag(s, id, x, trayCenterY(s));
    moveDrag(s, x, trayCenterY(s) - 5);
    expect(endDrag(s)).toBe(DROP_TRAY);
    expect(s.state[id]).toBe(STATE_TRAY);
    expect(s.slot[id]).toBeGreaterThanOrEqual(0);
  });

  it('mảnh sai chỗ vẫn nằm trên bảng, kể cả trên ô đã khoá, và nhặt lại được', () => {
    const s = setup();
    const a = s.trayOrder[0];
    const ta = target(s, a);
    expect(dragFromTrayTo(s, a, ta.X, ta.Y)).toBe(DROP_LOCK);
    const b = s.trayOrder.find((id) => s.state[id] === STATE_TRAY)!;
    expect(dragFromTrayTo(s, b, ta.X + 1, ta.Y + 1)).toBe(DROP_FLOAT);
    expect(s.state[b]).toBe(STATE_FLOAT);
    expect(hitTest(s, boardToScreenX(s, ta.X + 1), boardToScreenY(s, ta.Y + 1))).toBe(b);
  });

  it('màn có xoay: sai góc không khoá, tap xoay +90°', () => {
    const s = setup(3, 4, true);
    const id = s.trayOrder.find((i) => s.turns[i] % 4 !== 0)!;
    const t = target(s, id);
    expect(dragFromTrayTo(s, id, t.X, t.Y)).toBe(DROP_FLOAT);
    while (s.turns[id] % 4 !== 0) expect(rotatePiece(s, id)).toBe(true);
    beginDrag(s, id, boardToScreenX(s, t.X), boardToScreenY(s, t.Y));
    expect(endDrag(s)).toBe(DROP_LOCK);
    expect(rotatePiece(s, id)).toBe(false);
  });

  it('màn không xoay: tap không xoay', () => {
    const s = setup();
    expect(rotatePiece(s, 0)).toBe(false);
  });

  it('bộ lọc mảnh viền', () => {
    const s = setup(4, 5);
    setEdgeOnly(s, true);
    for (let i = 0; i < s.n; i++) expect(s.slot[i] >= 0).toBe(s.isEdge[i]);
    setEdgeOnly(s, false);
    for (let i = 0; i < s.n; i++) expect(s.slot[i]).toBeGreaterThanOrEqual(0);
  });

  it('tự giải → thắng', () => {
    const s = setup();
    for (let i = 0; i < s.n; i++) forceLock(s, i);
    expect(isSolved(s)).toBe(true);
  });

  it('lưu & khôi phục lượt dở', () => {
    const s = setup(3, 4, true);
    const a = s.trayOrder[0];
    forceLock(s, a);
    const b = s.trayOrder[1];
    const tb = target(s, (b + 1) % s.n);
    dragFromTrayTo(s, b, tb.X, tb.Y);
    const saved = serializePieces(s);
    const shape = generatePuzzle({ cols: 3, rows: 4, width: 1536, height: 2048, seed: 42 });
    const r = createPuzzleState(shape, { rotation: true, ...initialLayout(12, 42, true), saved });
    expect(r.locked).toBe(1);
    expect(r.state[a]).toBe(STATE_LOCKED);
    expect(r.state[b]).toBe(STATE_FLOAT);
    expect(r.bx[b]).toBeCloseTo(s.bx[b]);
    expect(r.turns[b]).toBe(((s.turns[b] % 4) + 4) % 4);
  });

  it('zoom chỉ bật từ 48 mảnh và bị kẹp 1×–2.5×', () => {
    const small = setup(3, 4);
    zoomAround(small, 2, 100, 100);
    expect(small.zoom).toBe(1);
    const big = setup(6, 8);
    zoomAround(big, 9, 200, 200);
    expect(big.zoom).toBe(2.5);
    expect(big.panX).toBeLessThanOrEqual(0);
    expect(big.panX).toBeGreaterThanOrEqual(big.viewW - big.viewW * 2.5);
  });
});

describe('applyLayout (D-033)', () => {
  it('bảng kín bề ngang màn khi đủ chiều cao, chỉ chừa lề 4 px', () => {
    const shape = generatePuzzle({ cols: 3, rows: 3, width: 1536, height: 2048, seed: 7 });
    const s = createPuzzleState(shape, { rotation: false, ...initialLayout(9, 7, false) });
    applyLayout(s, 412, 690, 116);
    expect(s.viewW).toBeCloseTo(404, 0);
    expect(s.boardX).toBeCloseTo(4, 0);
    expect(s.boardY + s.viewH).toBeLessThanOrEqual(690 - 116);
  });
});
