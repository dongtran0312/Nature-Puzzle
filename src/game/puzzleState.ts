/**
 * Trạng thái màn chơi chạy trên UI thread (SPEC §3.3, §7.3).
 * Toàn bộ là worklet thuần: gesture gọi trực tiếp, không qua React state mỗi frame.
 * Cùng một object được sửa tại chỗ; mỗi frame `step` báo có thay đổi để vẽ lại.
 *
 * Hệ toạ độ:
 *  - board: pixel của ảnh gốc (0..W, 0..H). Mảnh nổi/đã khoá lưu tâm mảnh ở hệ này.
 *  - screen: pixel của Canvas. board → screen = boardX + panX + X * s0 * zoom.
 */
import type { PieceSave } from '@/data/models';

import type { PuzzleShape } from './pieceGenerator';
import { canSnap } from './snap';

export const STATE_TRAY = 0;
export const STATE_FLOAT = 1;
export const STATE_LOCKED = 2;
export const STATE_DRAG = 3;

/** Thời gian animation (SPEC §3.3): hít 120ms, xoay 150ms. Dùng hằng số mũ cho mượt. */
const SNAP_TAU_MS = 30;
const ROTATE_TAU_MS = 38;
const TRAY_GAP = 10;
const ZOOM_MIN = 1;
const ZOOM_MAX = 2.5;
/** Màn có từ 48 mảnh trở lên mới cho zoom (SPEC §3.3.6). */
export const ZOOM_MIN_PIECES = 48;

export type PuzzleState = {
  n: number;
  cols: number;
  rows: number;
  W: number;
  H: number;
  cellW: number;
  cellH: number;
  margin: number;
  rotation: boolean;
  zoomEnabled: boolean;

  state: number[];
  /** Vị trí đích (board). */
  bx: number[];
  by: number[];
  /** Vị trí đang hiển thị (board), tiến dần về đích. */
  dx: number[];
  dy: number[];
  /** Số lần xoay 90° (không chuẩn hoá để animation luôn quay cùng chiều). */
  turns: number[];
  /** Góc đang hiển thị (độ). */
  ang: number[];
  /** Ô trong khay, -1 nếu không hiện trong khay. */
  slot: number[];
  isEdge: boolean[];
  trayOrder: number[];
  edgeOnly: boolean;

  drag: number;
  sx: number;
  sy: number;
  grabDX: number;
  grabDY: number;

  locked: number;
  paused: boolean;
  dirty: boolean;

  // Bố cục (screen)
  boardX: number;
  boardY: number;
  viewW: number;
  viewH: number;
  s0: number;
  zoom: number;
  panX: number;
  panY: number;
  trayX: number;
  trayY: number;
  trayW: number;
  trayH: number;
  ts: number;
  slotW: number;
  scroll: number;
  scrollMax: number;
  scrollVel: number;
};

export function clampPan(s: PuzzleState): void {
  'worklet';
  s.zoom = Math.min(Math.max(s.zoom, ZOOM_MIN), ZOOM_MAX);
  const minX = s.viewW - s.viewW * s.zoom;
  const minY = s.viewH - s.viewH * s.zoom;
  s.panX = Math.min(0, Math.max(minX, s.panX));
  s.panY = Math.min(0, Math.max(minY, s.panY));
}

/** Xếp lại các mảnh trong khay theo thứ tự xáo; áp dụng bộ lọc "Mảnh viền". */
export function relayoutTray(s: PuzzleState): void {
  'worklet';
  let k = 0;
  for (let j = 0; j < s.trayOrder.length; j++) {
    const id = s.trayOrder[j];
    if (s.state[id] === STATE_TRAY && (!s.edgeOnly || s.isEdge[id])) {
      s.slot[id] = k++;
    } else {
      s.slot[id] = -1;
    }
  }
  s.scrollMax = Math.max(0, k * s.slotW + TRAY_GAP - s.trayW);
  s.scroll = Math.min(Math.max(0, s.scroll), s.scrollMax);
  s.dirty = true;
}

export function traySlotCenterX(s: PuzzleState, slot: number): number {
  'worklet';
  return s.trayX + TRAY_GAP + slot * s.slotW + (s.slotW - TRAY_GAP) / 2 - s.scroll;
}

export function trayCenterY(s: PuzzleState): number {
  'worklet';
  return s.trayY + s.trayH / 2;
}

export function boardScale(s: PuzzleState): number {
  'worklet';
  return s.s0 * s.zoom;
}

export function boardToScreenX(s: PuzzleState, x: number): number {
  'worklet';
  return s.boardX + s.panX + x * s.s0 * s.zoom;
}

export function boardToScreenY(s: PuzzleState, y: number): number {
  'worklet';
  return s.boardY + s.panY + y * s.s0 * s.zoom;
}

export function screenToBoardX(s: PuzzleState, x: number): number {
  'worklet';
  return (x - s.boardX - s.panX) / (s.s0 * s.zoom);
}

export function screenToBoardY(s: PuzzleState, y: number): number {
  'worklet';
  return (y - s.boardY - s.panY) / (s.s0 * s.zoom);
}

export function isInTray(s: PuzzleState, y: number): boolean {
  'worklet';
  return y >= s.trayY;
}

export function isInBoardView(s: PuzzleState, x: number, y: number): boolean {
  'worklet';
  return x >= s.boardX && x <= s.boardX + s.viewW && y >= s.boardY && y <= s.boardY + s.viewH;
}

function cellIdAt(s: PuzzleState, X: number, Y: number): number {
  'worklet';
  if (X < 0 || Y < 0 || X >= s.W || Y >= s.H) return -1;
  return Math.floor(Y / s.cellH) * s.cols + Math.floor(X / s.cellW);
}

/** Trả mảnh về khay (giữ thứ tự xáo ban đầu). */
export function returnToTray(s: PuzzleState, id: number): void {
  'worklet';
  s.state[id] = STATE_TRAY;
  relayoutTray(s);
}

export function scrollTray(s: PuzzleState, delta: number): void {
  'worklet';
  s.scroll = Math.min(Math.max(0, s.scroll + delta), s.scrollMax);
  s.dirty = true;
}

export function createPuzzleState(
  shape: PuzzleShape,
  opts: {
    rotation: boolean;
    trayOrder: number[];
    quarterTurns: number[];
    saved?: PieceSave[] | null;
  },
): PuzzleState {
  const n = shape.pieces.length;
  const s: PuzzleState = {
    n,
    cols: shape.cols,
    rows: shape.rows,
    W: shape.width,
    H: shape.height,
    cellW: shape.cellW,
    cellH: shape.cellH,
    margin: shape.margin,
    rotation: opts.rotation,
    zoomEnabled: n >= ZOOM_MIN_PIECES,
    state: new Array(n).fill(STATE_TRAY),
    bx: shape.pieces.map((p) => p.cell.x + p.cell.w / 2),
    by: shape.pieces.map((p) => p.cell.y + p.cell.h / 2),
    dx: new Array(n).fill(0),
    dy: new Array(n).fill(0),
    turns: opts.rotation ? opts.quarterTurns.slice() : new Array(n).fill(0),
    ang: [],
    slot: new Array(n).fill(-1),
    isEdge: shape.pieces.map((p) => p.isEdge),
    trayOrder: opts.trayOrder.slice(),
    edgeOnly: false,
    drag: -1,
    sx: 0,
    sy: 0,
    grabDX: 0,
    grabDY: 0,
    locked: 0,
    paused: false,
    dirty: true,
    boardX: 0,
    boardY: 0,
    viewW: 0,
    viewH: 0,
    s0: 1,
    zoom: 1,
    panX: 0,
    panY: 0,
    trayX: 0,
    trayY: 0,
    trayW: 0,
    trayH: 0,
    ts: 1,
    slotW: 1,
    scroll: 0,
    scrollMax: 0,
    scrollVel: 0,
  };
  if (opts.saved && opts.saved.length === n) {
    opts.saved.forEach((p, i) => {
      s.state[i] = p.state;
      if (p.state === STATE_LOCKED) {
        s.locked++;
      } else if (p.state === STATE_FLOAT) {
        s.bx[i] = p.x;
        s.by[i] = p.y;
      }
      s.turns[i] = opts.rotation ? p.turns : 0;
    });
  }
  for (let i = 0; i < n; i++) {
    s.dx[i] = s.bx[i];
    s.dy[i] = s.by[i];
  }
  s.ang = s.turns.map((t) => t * 90);
  relayoutTray(s);
  return s;
}

/** Xuất trạng thái để lưu lượt dở (SPEC §3.4). Mảnh đang kéo coi như về khay. */
export function serializePieces(s: PuzzleState): PieceSave[] {
  'worklet';
  const out: PieceSave[] = [];
  for (let i = 0; i < s.n; i++) {
    const st = s.state[i];
    const saveState = st === STATE_LOCKED ? 2 : st === STATE_FLOAT ? 1 : 0;
    out.push({
      state: saveState as 0 | 1 | 2,
      x: s.bx[i],
      y: s.by[i],
      turns: ((s.turns[i] % 4) + 4) % 4,
    });
  }
  return out;
}

/** Tính bố cục: bảng phía trên (3:4, căn giữa), khay dải ngang phía dưới. */
export function applyLayout(
  s: PuzzleState,
  width: number,
  height: number,
  trayHeight: number,
): void {
  'worklet';
  const pad = 12;
  const boardAreaH = Math.max(0, height - trayHeight - pad);
  const availW = width - pad * 2;
  const availH = boardAreaH - pad;
  const s0 = Math.max(0.01, Math.min(availW / s.W, availH / s.H));
  s.s0 = s0;
  s.viewW = s.W * s0;
  s.viewH = s.H * s0;
  s.boardX = (width - s.viewW) / 2;
  s.boardY = pad + (availH - s.viewH) / 2;
  s.trayX = 0;
  s.trayY = height - trayHeight;
  s.trayW = width;
  s.trayH = trayHeight;
  const bw = s.cellW + 2 * s.margin;
  const bh = s.cellH + 2 * s.margin;
  const maxDim = Math.max(bw, bh);
  s.ts = (trayHeight * 0.78) / maxDim;
  s.slotW = maxDim * s.ts * 0.82 + TRAY_GAP;
  clampPan(s);
  relayoutTray(s);
  s.dirty = true;
}

/** Mảnh nằm dưới điểm chạm: ưu tiên khay nếu chạm trong khay; trên bảng chỉ lấy mảnh nổi. */
export function hitTest(s: PuzzleState, x: number, y: number): number {
  'worklet';
  if (isInTray(s, y)) {
    const rel = x - s.trayX - TRAY_GAP + s.scroll;
    if (rel < 0) return -1;
    const slot = Math.floor(rel / s.slotW);
    for (let i = 0; i < s.n; i++) if (s.slot[i] === slot && s.state[i] === STATE_TRAY) return i;
    return -1;
  }
  if (!isInBoardView(s, x, y)) return -1;
  const X = screenToBoardX(s, x);
  const Y = screenToBoardY(s, y);
  // Mảnh đã khoá vẽ đè lên mảnh nổi → chạm vào ô đã khoá không nhặt gì.
  const under = cellIdAt(s, X, Y);
  if (under >= 0 && s.state[under] === STATE_LOCKED) return -1;
  const hw = s.cellW / 2 + s.margin * 0.5;
  const hh = s.cellH / 2 + s.margin * 0.5;
  for (let i = s.n - 1; i >= 0; i--) {
    if (s.state[i] !== STATE_FLOAT) continue;
    const odd = ((s.turns[i] % 4) + 4) % 2 === 1;
    const ex = odd ? hh : hw;
    const ey = odd ? hw : hh;
    if (Math.abs(X - s.bx[i]) <= ex && Math.abs(Y - s.by[i]) <= ey) return i;
  }
  return -1;
}

export function beginDrag(s: PuzzleState, id: number, x: number, y: number): void {
  'worklet';
  if (id < 0 || s.state[id] === STATE_LOCKED) return;
  if (s.state[id] === STATE_FLOAT) {
    s.grabDX = boardToScreenX(s, s.bx[id]) - x;
    s.grabDY = boardToScreenY(s, s.by[id]) - y;
  } else {
    s.grabDX = 0;
    s.grabDY = 0;
  }
  const fromTray = s.state[id] === STATE_TRAY;
  s.state[id] = STATE_DRAG;
  s.drag = id;
  s.sx = x + s.grabDX;
  s.sy = y + s.grabDY;
  if (fromTray) relayoutTray(s);
  s.dirty = true;
}

export function moveDrag(s: PuzzleState, x: number, y: number): void {
  'worklet';
  if (s.drag < 0) return;
  s.sx = x + s.grabDX;
  s.sy = y + s.grabDY;
  s.dirty = true;
}

export const DROP_NONE = 0;
export const DROP_LOCK = 1;
export const DROP_FLOAT = 2;
export const DROP_TRAY = 3;

/** Thả mảnh đang kéo. Trả về loại kết quả để phát âm thanh / cập nhật tiến trình. */
export function endDrag(s: PuzzleState): number {
  'worklet';
  const id = s.drag;
  if (id < 0) return DROP_NONE;
  s.drag = -1;
  s.dirty = true;
  const x = s.sx;
  const y = s.sy;
  if (isInTray(s, y) || !isInBoardView(s, x, y)) {
    returnToTray(s, id);
    return DROP_TRAY;
  }
  const X = screenToBoardX(s, x);
  const Y = screenToBoardY(s, y);
  const tx = s.bx[id];
  const ty = s.by[id];
  const targetX = (id % s.cols) * s.cellW + s.cellW / 2;
  const targetY = Math.floor(id / s.cols) * s.cellH + s.cellH / 2;
  if (
    canSnap({
      center: { x: X, y: Y },
      target: { x: targetX, y: targetY },
      pieceSide: Math.min(s.cellW, s.cellH),
      quarterTurns: s.turns[id],
    })
  ) {
    s.state[id] = STATE_LOCKED;
    s.dx[id] = X;
    s.dy[id] = Y;
    s.bx[id] = targetX;
    s.by[id] = targetY;
    s.locked++;
    return DROP_LOCK;
  }
  // Không để mảnh nổi nằm lên ô đã khoá (SPEC §3.1) → về khay.
  const under = cellIdAt(s, X, Y);
  if (under >= 0 && s.state[under] === STATE_LOCKED) {
    s.bx[id] = tx;
    s.by[id] = ty;
    returnToTray(s, id);
    return DROP_TRAY;
  }
  const cx = Math.min(Math.max(X, 0), s.W);
  const cy = Math.min(Math.max(Y, 0), s.H);
  s.state[id] = STATE_FLOAT;
  s.bx[id] = cx;
  s.by[id] = cy;
  s.dx[id] = cx;
  s.dy[id] = cy;
  return DROP_FLOAT;
}

/** Huỷ kéo (vd. tạm dừng giữa chừng): mảnh về khay. */
export function cancelDrag(s: PuzzleState): void {
  'worklet';
  if (s.drag < 0) return;
  const id = s.drag;
  s.drag = -1;
  returnToTray(s, id);
}

/** Chạm nhanh: xoay +90° (chỉ màn có xoay, mảnh chưa khoá). */
export function rotatePiece(s: PuzzleState, id: number): boolean {
  'worklet';
  if (!s.rotation || id < 0 || s.state[id] === STATE_LOCKED) return false;
  s.turns[id] += 1;
  s.dirty = true;
  return true;
}

/** Đặt thẳng một mảnh vào chỗ (nút debug "Tự giải"). */
export function forceLock(s: PuzzleState, id: number): boolean {
  'worklet';
  if (s.state[id] === STATE_LOCKED) return false;
  if (s.drag === id) s.drag = -1;
  const wasTray = s.state[id] === STATE_TRAY;
  const targetX = (id % s.cols) * s.cellW + s.cellW / 2;
  const targetY = Math.floor(id / s.cols) * s.cellH + s.cellH / 2;
  if (wasTray) {
    // Bay từ khay: bắt đầu từ mép dưới bảng.
    s.dx[id] = targetX;
    s.dy[id] = s.H * 1.1;
  }
  s.turns[id] = Math.round(s.turns[id] / 4) * 4;
  s.state[id] = STATE_LOCKED;
  s.bx[id] = targetX;
  s.by[id] = targetY;
  s.locked++;
  if (wasTray) relayoutTray(s);
  s.dirty = true;
  return true;
}

export function setEdgeOnly(s: PuzzleState, edgeOnly: boolean): void {
  'worklet';
  s.edgeOnly = edgeOnly;
  s.scroll = 0;
  relayoutTray(s);
}

/** Zoom quanh tiêu điểm (screen), giữ điểm dưới ngón tay đứng yên. */
export function zoomAround(s: PuzzleState, newZoom: number, fx: number, fy: number): void {
  'worklet';
  if (!s.zoomEnabled) return;
  const z = Math.min(Math.max(newZoom, ZOOM_MIN), ZOOM_MAX);
  const X = screenToBoardX(s, fx);
  const Y = screenToBoardY(s, fy);
  s.zoom = z;
  s.panX = fx - s.boardX - X * s.s0 * z;
  s.panY = fy - s.boardY - Y * s.s0 * z;
  clampPan(s);
  s.dirty = true;
}

export function panBoard(s: PuzzleState, ddx: number, ddy: number): void {
  'worklet';
  if (!s.zoomEnabled) return;
  s.panX += ddx;
  s.panY += ddy;
  clampPan(s);
  s.dirty = true;
}

/** Bước animation. Trả true nếu cần vẽ lại. */
export function step(s: PuzzleState, dtMs: number): boolean {
  'worklet';
  let changed = s.dirty;
  s.dirty = false;
  const dt = Math.min(Math.max(dtMs, 0), 64);
  const kPos = 1 - Math.exp(-dt / SNAP_TAU_MS);
  const kAng = 1 - Math.exp(-dt / ROTATE_TAU_MS);
  for (let i = 0; i < s.n; i++) {
    const ex = s.bx[i] - s.dx[i];
    const ey = s.by[i] - s.dy[i];
    if (Math.abs(ex) > 0.05 || Math.abs(ey) > 0.05) {
      s.dx[i] += ex * kPos;
      s.dy[i] += ey * kPos;
      changed = true;
    } else if (ex !== 0 || ey !== 0) {
      s.dx[i] = s.bx[i];
      s.dy[i] = s.by[i];
      changed = true;
    }
    const target = s.turns[i] * 90;
    const ea = target - s.ang[i];
    if (Math.abs(ea) > 0.1) {
      s.ang[i] += ea * kAng;
      changed = true;
    } else if (ea !== 0) {
      s.ang[i] = target;
      changed = true;
    }
  }
  if (s.scrollVel !== 0 && s.drag < 0) {
    scrollTray(s, s.scrollVel * (dt / 1000));
    s.scrollVel *= Math.exp(-dt / 280);
    if (Math.abs(s.scrollVel) < 20 || s.scroll <= 0 || s.scroll >= s.scrollMax) s.scrollVel = 0;
    changed = true;
  }
  return changed;
}

export function isSolved(s: PuzzleState): boolean {
  'worklet';
  return s.locked >= s.n;
}
