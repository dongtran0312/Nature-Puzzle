import type { LevelProgress } from './models';
import {
  isLevelUnlocked,
  isThemeCompleted,
  isThemeUnlocked,
  nextLevelToPlay,
  unlocksNewTheme,
} from './unlock';

const done = (...ids: number[]) =>
  Object.fromEntries(
    ids.map((id) => [
      String(id),
      { completed: true, bestTimeMs: 1, plays: 1, firstCompletedAt: null } as LevelProgress,
    ]),
  );

describe('unlock', () => {
  it('màn 1 mở sẵn, các màn khác khoá', () => {
    expect(isLevelUnlocked(1, {})).toBe(true);
    expect(isLevelUnlocked(2, {})).toBe(false);
    expect(isLevelUnlocked(50, {})).toBe(false);
  });

  it('thắng màn N mở màn N+1', () => {
    const p = done(1, 2);
    expect(isLevelUnlocked(3, p)).toBe(true);
    expect(isLevelUnlocked(4, p)).toBe(false);
  });

  it('chủ đề sau chỉ mở khi thắng màn 5 chủ đề trước', () => {
    expect(isThemeUnlocked(2, 5, done(1, 2, 3, 4))).toBe(false);
    expect(isThemeUnlocked(2, 5, done(1, 2, 3, 4, 5))).toBe(true);
    expect(isThemeUnlocked(1, 5, {})).toBe(true);
    expect(isThemeCompleted(1, 5, done(1, 2, 3, 4, 5))).toBe(true);
    expect(isThemeCompleted(1, 5, done(1, 2, 3, 5))).toBe(false);
  });

  it('cờ debug mở hết', () => {
    expect(isLevelUnlocked(50, {}, true)).toBe(true);
    expect(isThemeUnlocked(10, 5, {}, true)).toBe(true);
  });

  it('chơi tiếp → màn chưa thắng thấp nhất', () => {
    const ids = Array.from({ length: 50 }, (_, i) => i + 1);
    expect(nextLevelToPlay(ids, {})).toBe(1);
    expect(nextLevelToPlay(ids, done(1, 2, 3))).toBe(4);
    expect(nextLevelToPlay(ids, done(...ids))).toBe(50);
  });

  it('màn 5 mở chủ đề mới, trừ màn cuối game', () => {
    expect(unlocksNewTheme({ id: 5, themeId: 'forest', indexInTheme: 5 }, 5, 50)).toBe(true);
    expect(unlocksNewTheme({ id: 4, themeId: 'forest', indexInTheme: 4 }, 5, 50)).toBe(false);
    expect(unlocksNewTheme({ id: 50, themeId: 'aurora', indexInTheme: 5 }, 5, 50)).toBe(false);
  });
});
