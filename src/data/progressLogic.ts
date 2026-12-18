/**
 * Logic tiến trình thuần TS (SPEC §4.1, §5, §8.3, §8.4, §9.3). Mọi hàm trả object mới.
 */
import type { DailyResult, LevelProgress, Progress } from './models';

export function defaultProgress(nowIso = new Date(0).toISOString()): Progress {
  return {
    schemaVersion: 1,
    updatedAt: nowIso,
    levels: {},
    daily: {},
    dailyStreak: { current: 0, best: 0, lastDate: null },
    stats: { piecesPlaced: 0, totalPlayMs: 0, previewsUsed: 0, rotatedLevelsWon: 0 },
    entitlements: { removeAds: false },
    adState: { winsSinceInterstitial: 0, lastInterstitialAt: null },
    achievements: {},
  };
}

/** Bổ sung trường thiếu (file cũ / dữ liệu đám mây) — không bao giờ xoá dữ liệu có sẵn. */
export function normalizeProgress(raw: unknown): Progress | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<Progress>;
  if (p.schemaVersion !== 1 || typeof p.levels !== 'object' || p.levels === null) return null;
  const d = defaultProgress(p.updatedAt);
  return {
    ...d,
    ...p,
    levels: { ...p.levels },
    daily: { ...(p.daily ?? {}) },
    dailyStreak: { ...d.dailyStreak, ...(p.dailyStreak ?? {}) },
    stats: { ...d.stats, ...(p.stats ?? {}) },
    entitlements: { ...d.entitlements, ...(p.entitlements ?? {}) },
    adState: { ...d.adState, ...(p.adState ?? {}) },
    achievements: { ...(p.achievements ?? {}) },
  } as Progress;
}

const emptyLevel = (): LevelProgress => ({
  completed: false,
  bestTimeMs: null,
  plays: 0,
  firstCompletedAt: null,
});

export function recordLevelStart(p: Progress, levelId: number, nowIso: string): Progress {
  const key = String(levelId);
  const lv = p.levels[key] ?? emptyLevel();
  return {
    ...p,
    updatedAt: nowIso,
    levels: { ...p.levels, [key]: { ...lv, plays: lv.plays + 1 } },
  };
}

export type WinInfo = { timeMs: number; rotation: boolean; firstWin: boolean; newBest: boolean };

/** Thắng màn: đánh dấu hoàn thành, cập nhật thời gian tốt nhất (chơi lại chỉ cập nhật best). */
export function recordLevelWin(
  p: Progress,
  levelId: number,
  timeMs: number,
  rotation: boolean,
  nowIso: string,
): { progress: Progress; info: WinInfo } {
  const key = String(levelId);
  const lv = p.levels[key] ?? emptyLevel();
  const firstWin = !lv.completed;
  const newBest = lv.bestTimeMs === null || timeMs < lv.bestTimeMs;
  const next: LevelProgress = {
    completed: true,
    bestTimeMs: newBest ? timeMs : lv.bestTimeMs,
    plays: Math.max(lv.plays, 1),
    firstCompletedAt: lv.firstCompletedAt ?? nowIso,
  };
  return {
    progress: {
      ...p,
      updatedAt: nowIso,
      levels: { ...p.levels, [key]: next },
      stats: {
        ...p.stats,
        rotatedLevelsWon: p.stats.rotatedLevelsWon + (firstWin && rotation ? 1 : 0),
      },
    },
    info: { timeMs, rotation, firstWin, newBest },
  };
}

export function addStats(p: Progress, delta: Partial<Progress['stats']>, nowIso: string): Progress {
  return {
    ...p,
    updatedAt: nowIso,
    stats: {
      piecesPlaced: p.stats.piecesPlaced + (delta.piecesPlaced ?? 0),
      totalPlayMs: p.stats.totalPlayMs + (delta.totalPlayMs ?? 0),
      previewsUsed: p.stats.previewsUsed + (delta.previewsUsed ?? 0),
      rotatedLevelsWon: p.stats.rotatedLevelsWon + (delta.rotatedLevelsWon ?? 0),
    },
  };
}

// ---------- Ngày UTC & daily ----------

export function utcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dateSeed(dateStr: string): number {
  return Number(dateStr.replace(/-/g, ''));
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return utcDateString(d);
}

/** Mili giây tới 00:00 UTC hôm sau (đồng hồ đếm ngược tới đề tiếp theo). */
export function msUntilNextUtcDay(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}

/** Streak tính theo số ngày UTC liên tiếp có hoàn thành daily. Xem DECISIONS D-016. */
export function nextStreak(prev: Progress['dailyStreak'], date: string): Progress['dailyStreak'] {
  if (prev.lastDate === date) return prev;
  const current = prev.lastDate && addDays(prev.lastDate, 1) === date ? prev.current + 1 : 1;
  return { current, best: Math.max(prev.best, current), lastDate: date };
}

/** Streak hiển thị: nếu bỏ lỡ hơn 1 ngày thì về 0. */
export function displayedStreak(streak: Progress['dailyStreak'], today: string): number {
  if (!streak.lastDate) return 0;
  return streak.lastDate === today || addDays(streak.lastDate, 1) === today ? streak.current : 0;
}

export type DailyOutcome = {
  progress: Progress;
  /** Lượt hoàn thành đầu tiên trong ngày → được gửi BXH. */
  firstCompletion: boolean;
};

export function recordDailyResult(
  p: Progress,
  date: string,
  timeMs: number | null,
  nowIso: string,
): DailyOutcome {
  const prev: DailyResult = p.daily[date] ?? { completed: false, timeMs: null, submitted: false };
  const completed = timeMs !== null;
  const firstCompletion = completed && !prev.completed;
  const next: DailyResult = {
    completed: prev.completed || completed,
    timeMs: prev.completed ? prev.timeMs : completed ? timeMs : prev.timeMs,
    submitted: prev.submitted,
  };
  return {
    firstCompletion,
    progress: {
      ...p,
      updatedAt: nowIso,
      daily: { ...p.daily, [date]: next },
      dailyStreak: completed ? nextStreak(p.dailyStreak, date) : p.dailyStreak,
    },
  };
}

export function markDailySubmitted(p: Progress, date: string): Progress {
  const d = p.daily[date];
  if (!d) return p;
  return { ...p, daily: { ...p.daily, [date]: { ...d, submitted: true } } };
}

// ---------- Gộp Saved Games (SPEC §8.4) ----------

const minNullable = (a: number | null, b: number | null) =>
  a === null ? b : b === null ? a : Math.min(a, b);
const minIso = (a: string | null, b: string | null) =>
  a === null ? b : b === null ? a : a < b ? a : b;
const maxIso = (a: string | null, b: string | null) =>
  a === null ? b : b === null ? a : a > b ? a : b;

/** Gộp hai bản tiến trình. Giao hoán, không mất dữ liệu. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const levels: Record<string, LevelProgress> = {};
  for (const key of new Set([...Object.keys(a.levels), ...Object.keys(b.levels)])) {
    const x = a.levels[key] ?? emptyLevel();
    const y = b.levels[key] ?? emptyLevel();
    levels[key] = {
      completed: x.completed || y.completed,
      bestTimeMs: minNullable(x.bestTimeMs, y.bestTimeMs),
      plays: Math.max(x.plays, y.plays),
      firstCompletedAt: minIso(x.firstCompletedAt, y.firstCompletedAt),
    };
  }
  const daily: Record<string, DailyResult> = {};
  for (const key of new Set([...Object.keys(a.daily), ...Object.keys(b.daily)])) {
    const x = a.daily[key] ?? { completed: false, timeMs: null, submitted: false };
    const y = b.daily[key] ?? { completed: false, timeMs: null, submitted: false };
    daily[key] = {
      completed: x.completed || y.completed,
      timeMs: minNullable(x.timeMs, y.timeMs),
      submitted: x.submitted || y.submitted,
    };
  }
  const sa = a.dailyStreak;
  const sb = b.dailyStreak;
  const later =
    sa.lastDate === sb.lastDate
      ? sa.current >= sb.current
        ? sa
        : sb
      : (sa.lastDate ?? '') > (sb.lastDate ?? '')
        ? sa
        : sb;
  const achievements: Record<string, boolean> = { ...a.achievements };
  for (const [k, v] of Object.entries(b.achievements)) achievements[k] = achievements[k] || v;
  return {
    schemaVersion: 1,
    updatedAt: maxIso(a.updatedAt, b.updatedAt) ?? a.updatedAt,
    levels,
    daily,
    dailyStreak: {
      current: later.current,
      lastDate: later.lastDate,
      best: Math.max(sa.best, sb.best, later.current),
    },
    stats: {
      piecesPlaced: Math.max(a.stats.piecesPlaced, b.stats.piecesPlaced),
      totalPlayMs: Math.max(a.stats.totalPlayMs, b.stats.totalPlayMs),
      previewsUsed: Math.max(a.stats.previewsUsed, b.stats.previewsUsed),
      rotatedLevelsWon: Math.max(a.stats.rotatedLevelsWon, b.stats.rotatedLevelsWon),
    },
    entitlements: { removeAds: a.entitlements.removeAds || b.entitlements.removeAds },
    adState: {
      winsSinceInterstitial: Math.max(
        a.adState.winsSinceInterstitial,
        b.adState.winsSinceInterstitial,
      ),
      lastInterstitialAt: maxIso(a.adState.lastInterstitialAt, b.adState.lastInterstitialAt),
    },
    achievements,
  };
}

// ---------- Tần suất interstitial (SPEC §9.3) ----------

export const INTERSTITIAL_EVERY_WINS = 3;
export const INTERSTITIAL_MIN_GAP_MS = 120_000;
/** Không hiện trước khi người chơi thắng màn 6. */
export const INTERSTITIAL_AFTER_LEVEL = 6;

/** Gọi sau mỗi lần thắng màn thường (không gọi cho daily). */
export function countWinForAds(p: Progress): Progress {
  return {
    ...p,
    adState: { ...p.adState, winsSinceInterstitial: p.adState.winsSinceInterstitial + 1 },
  };
}

export function shouldShowInterstitial(p: Progress, now: Date, kind: 'level' | 'daily'): boolean {
  if (kind === 'daily') return false;
  if (p.entitlements.removeAds) return false;
  if (!p.levels[String(INTERSTITIAL_AFTER_LEVEL)]?.completed) return false;
  if (p.adState.winsSinceInterstitial < INTERSTITIAL_EVERY_WINS) return false;
  const last = p.adState.lastInterstitialAt ? Date.parse(p.adState.lastInterstitialAt) : 0;
  return now.getTime() - last >= INTERSTITIAL_MIN_GAP_MS;
}

export function markInterstitialShown(p: Progress, now: Date): Progress {
  return { ...p, adState: { winsSinceInterstitial: 0, lastInterstitialAt: now.toISOString() } };
}
