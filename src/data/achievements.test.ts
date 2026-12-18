import { evaluateAchievements, markAchievements } from './achievements';
import { addStats, defaultProgress, recordDailyResult, recordLevelWin } from './progressLogic';

const T = '2026-12-18T00:00:00.000Z';
const win = {
  kind: 'levelWin' as const,
  themeOrder: 1,
  timeLimitSec: 0,
  elapsedMs: 1,
  previewsUsed: 1,
};

function winLevels(n: number) {
  let p = defaultProgress(T);
  for (let i = 1; i <= n; i++) p = recordLevelWin(p, i, 1, i > 30, T).progress;
  return p;
}

describe('achievements', () => {
  it('thắng màn 1 → Bước đầu; không báo lại lần sau', () => {
    const p = winLevels(1);
    expect(evaluateAchievements(p, win)).toEqual(['firstStep']);
    expect(evaluateAchievements(markAchievements(p, ['firstStep']), win)).toEqual([]);
  });

  it('chủ đề rừng, 5 chủ đề, cả 50 màn, 10 màn xoay', () => {
    expect(evaluateAchievements(winLevels(5), win)).toContain('forestKeeper');
    expect(evaluateAchievements(winLevels(25), win)).toContain('explorer');
    const all = evaluateAchievements(winLevels(50), win);
    expect(all).toEqual(expect.arrayContaining(['auroraWitness', 'rotationMaster']));
    expect(evaluateAchievements(winLevels(39), win)).not.toContain('rotationMaster');
  });

  it('Tay nhanh: còn ≥ 50% thời gian; Mắt tinh: từ chủ đề 4 không xem mẫu', () => {
    const p = winLevels(1);
    expect(evaluateAchievements(p, { ...win, timeLimitSec: 100, elapsedMs: 50000 })).toContain(
      'quickHands',
    );
    expect(evaluateAchievements(p, { ...win, timeLimitSec: 100, elapsedMs: 50001 })).not.toContain(
      'quickHands',
    );
    expect(evaluateAchievements(p, { ...win, themeOrder: 4, previewsUsed: 0 })).toContain(
      'sharpEye',
    );
    expect(evaluateAchievements(p, { ...win, themeOrder: 3, previewsUsed: 0 })).not.toContain(
      'sharpEye',
    );
  });

  it('mảnh cộng dồn và daily/streak', () => {
    let p = addStats(defaultProgress(T), { piecesPlaced: 1000 }, T);
    expect(evaluateAchievements(p, { kind: 'sync' })).toEqual(['hundredPieces', 'thousandPieces']);
    p = recordDailyResult(p, '2026-12-01', 1, T).progress;
    for (let d = 2; d <= 7; d++) p = recordDailyResult(p, `2026-12-0${d}`, 1, T).progress;
    expect(evaluateAchievements(p, { kind: 'sync' })).toEqual(
      expect.arrayContaining(['newDay', 'streak7']),
    );
    expect(evaluateAchievements(p, { kind: 'sync' })).not.toContain('streak30');
  });
});
