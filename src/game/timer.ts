/**
 * Đồng hồ thuần TS (SPEC §3.4, §4.2). Thời gian tính bằng ms, `now` truyền vào để test được.
 */

/** Số mảnh × giây/mảnh, ×1,2 nếu có xoay, làm tròn LÊN bội số 10 giây. 0 = không giới hạn. */
export function computeTimeLimitSec(
  pieces: number,
  secPerPiece: number | null,
  rotation: boolean,
): number {
  if (!secPerPiece) return 0;
  const raw = pieces * secPerPiece * (rotation ? 1.2 : 1);
  return Math.ceil(raw / 10 - 1e-9) * 10;
}

export type TimerState = {
  /** Thời gian đã chạy trước lần resume gần nhất. */
  accumulatedMs: number;
  /** Mốc bắt đầu chạy; null = đang dừng. */
  runningSince: number | null;
  /** Giới hạn (đã cộng thưởng); 0 = không giới hạn. */
  limitMs: number;
};

export function createTimer(limitSec: number, accumulatedMs = 0): TimerState {
  return { accumulatedMs, runningSince: null, limitMs: limitSec * 1000 };
}

export function startTimer(t: TimerState, now: number): TimerState {
  return t.runningSince === null ? { ...t, runningSince: now } : t;
}

export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.runningSince === null) return t;
  return {
    ...t,
    accumulatedMs: t.accumulatedMs + Math.max(0, now - t.runningSince),
    runningSince: null,
  };
}

export function elapsedMs(t: TimerState, now: number): number {
  return t.accumulatedMs + (t.runningSince === null ? 0 : Math.max(0, now - t.runningSince));
}

/** Còn lại (ms); Infinity nếu không giới hạn. */
export function remainingMs(t: TimerState, now: number): number {
  if (t.limitMs <= 0) return Infinity;
  return Math.max(0, t.limitMs - elapsedMs(t, now));
}

export function isTimeUp(t: TimerState, now: number): boolean {
  return t.limitMs > 0 && elapsedMs(t, now) >= t.limitMs;
}

export function addBonus(t: TimerState, bonusSec: number): TimerState {
  return t.limitMs > 0 ? { ...t, limitMs: t.limitMs + bonusSec * 1000 } : t;
}

/** "m:ss" — làm tròn lên giây khi đếm ngược để không hiện 0:00 khi còn thời gian. */
export function formatClock(ms: number, roundUp = false): string {
  const total = roundUp ? Math.ceil(ms / 1000) : Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
