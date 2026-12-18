/** 12 thành tích (SPEC §9.2) — đánh giá thuần TS từ tiến trình đã cập nhật. */
import type { Progress } from './models';

export const ACHIEVEMENTS = [
  'firstStep',
  'forestKeeper',
  'explorer',
  'auroraWitness',
  'quickHands',
  'sharpEye',
  'rotationMaster',
  'hundredPieces',
  'thousandPieces',
  'newDay',
  'streak7',
  'streak30',
] as const;
export type AchievementKey = (typeof ACHIEVEMENTS)[number];

export type LevelWinEvent = {
  kind: 'levelWin';
  themeOrder: number;
  timeLimitSec: number;
  elapsedMs: number;
  previewsUsed: number;
};

export type AchievementEvent = LevelWinEvent | { kind: 'sync' };

const LEVELS_PER_THEME = 5;
const TOTAL_LEVELS = 50;

function themeDone(p: Progress, order: number): boolean {
  for (let i = 1; i <= LEVELS_PER_THEME; i++) {
    if (!p.levels[String((order - 1) * LEVELS_PER_THEME + i)]?.completed) return false;
  }
  return true;
}

/** Trả về các thành tích vừa đạt (chưa có trong progress.achievements). */
export function evaluateAchievements(p: Progress, event: AchievementEvent): AchievementKey[] {
  const got = new Set<AchievementKey>();
  if (p.levels['1']?.completed) got.add('firstStep');
  if (themeDone(p, 1)) got.add('forestKeeper');
  let themes = 0;
  for (let t = 1; t <= TOTAL_LEVELS / LEVELS_PER_THEME; t++) if (themeDone(p, t)) themes++;
  if (themes >= 5) got.add('explorer');
  if (themes >= TOTAL_LEVELS / LEVELS_PER_THEME) got.add('auroraWitness');
  if (p.stats.rotatedLevelsWon >= 10) got.add('rotationMaster');
  if (p.stats.piecesPlaced >= 100) got.add('hundredPieces');
  if (p.stats.piecesPlaced >= 1000) got.add('thousandPieces');
  if (Object.values(p.daily).some((d) => d.completed)) got.add('newDay');
  if (p.dailyStreak.best >= 7) got.add('streak7');
  if (p.dailyStreak.best >= 30) got.add('streak30');
  if (event.kind === 'levelWin') {
    if (event.timeLimitSec > 0 && event.elapsedMs <= event.timeLimitSec * 500)
      got.add('quickHands');
    if (event.themeOrder >= 4 && event.previewsUsed === 0) got.add('sharpEye');
  }
  return ACHIEVEMENTS.filter((k) => got.has(k) && !p.achievements[k]);
}

export function markAchievements(p: Progress, keys: AchievementKey[]): Progress {
  if (!keys.length) return p;
  const achievements = { ...p.achievements };
  for (const k of keys) achievements[k] = true;
  return { ...p, achievements };
}
