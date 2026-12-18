/** Quy tắc mở khoá (SPEC §4.1) — thuần TS. */
import type { LevelProgress } from './models';

export type LevelLike = { id: number; themeId: string; indexInTheme: number };

type ProgressMap = Record<string, LevelProgress | undefined>;

export function isCompleted(levels: ProgressMap, id: number): boolean {
  return !!levels[String(id)]?.completed;
}

/** Màn 1 mở sẵn; thắng màn N thì mở màn N+1. Màn đầu chủ đề T+1 cần thắng màn 5 của chủ đề T. */
export function isLevelUnlocked(id: number, levels: ProgressMap, unlockAll = false): boolean {
  if (unlockAll || id <= 1) return true;
  return isCompleted(levels, id - 1) || isCompleted(levels, id);
}

/** Chủ đề mở khi màn đầu của nó mở. */
export function isThemeUnlocked(
  themeOrder: number,
  levelsPerTheme: number,
  levels: ProgressMap,
  unlockAll = false,
): boolean {
  const firstId = (themeOrder - 1) * levelsPerTheme + 1;
  return isLevelUnlocked(firstId, levels, unlockAll);
}

export function isThemeCompleted(
  themeOrder: number,
  levelsPerTheme: number,
  levels: ProgressMap,
): boolean {
  for (let i = 1; i <= levelsPerTheme; i++) {
    if (!isCompleted(levels, (themeOrder - 1) * levelsPerTheme + i)) return false;
  }
  return true;
}

/** "Chơi tiếp": màn chưa thắng có id nhỏ nhất đã mở; hết thì màn cuối. */
export function nextLevelToPlay(allIds: number[], levels: ProgressMap): number {
  const sorted = [...allIds].sort((a, b) => a - b);
  for (const id of sorted) {
    if (!isCompleted(levels, id) && isLevelUnlocked(id, levels)) return id;
  }
  return sorted[sorted.length - 1];
}

/** Thắng màn `id` có mở chủ đề mới không (là màn 5 và còn chủ đề sau). */
export function unlocksNewTheme(
  level: LevelLike,
  levelsPerTheme: number,
  totalLevels: number,
): boolean {
  return level.indexInTheme === levelsPerTheme && level.id < totalLevels;
}

/** Thử thách hàng ngày mở sau khi thắng màn 5 (SPEC §5). */
export const DAILY_UNLOCK_LEVEL = 5;
