import type { Progress } from './models';
import {
  addDays,
  countWinForAds,
  dateSeed,
  defaultProgress,
  displayedStreak,
  markInterstitialShown,
  mergeProgress,
  msUntilNextUtcDay,
  nextStreak,
  normalizeProgress,
  recordDailyResult,
  recordLevelStart,
  recordLevelWin,
  shouldShowInterstitial,
  utcDateString,
} from './progressLogic';

const T = '2026-12-18T09:00:00.000Z';

function sample(seed: number): Progress {
  let p = defaultProgress(T);
  for (let i = 1; i <= seed; i++)
    p = recordLevelWin(p, i, 1000 * (i + seed), i % 2 === 0, T).progress;
  p = recordDailyResult(p, '2026-12-1' + (seed % 9), 5000 + seed, T).progress;
  p = { ...p, stats: { ...p.stats, piecesPlaced: seed * 10, previewsUsed: 7 - seed } };
  return p;
}

describe('thắng màn', () => {
  it('lần đầu đánh dấu hoàn thành; chơi lại chỉ cập nhật best', () => {
    let p = recordLevelStart(defaultProgress(T), 1, T);
    const a = recordLevelWin(p, 1, 50000, false, T);
    expect(a.info).toMatchObject({ firstWin: true, newBest: true });
    p = a.progress;
    const b = recordLevelWin(p, 1, 60000, false, '2026-12-19T00:00:00.000Z');
    expect(b.info).toMatchObject({ firstWin: false, newBest: false });
    expect(b.progress.levels['1']).toMatchObject({
      completed: true,
      bestTimeMs: 50000,
      firstCompletedAt: T,
    });
    const c = recordLevelWin(b.progress, 1, 40000, false, T);
    expect(c.progress.levels['1'].bestTimeMs).toBe(40000);
  });

  it('đếm màn có xoay chỉ ở lần thắng đầu', () => {
    let p = defaultProgress(T);
    p = recordLevelWin(p, 16, 1, true, T).progress;
    p = recordLevelWin(p, 16, 1, true, T).progress;
    expect(p.stats.rotatedLevelsWon).toBe(1);
  });
});

describe('ngày UTC & streak', () => {
  it('ngày, seed, đếm ngược', () => {
    expect(utcDateString(new Date('2026-12-18T23:59:59Z'))).toBe('2026-12-18');
    expect(dateSeed('2026-12-18')).toBe(20261218);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(msUntilNextUtcDay(new Date('2026-12-18T23:00:00Z'))).toBe(3600_000);
  });

  it('streak tăng khi liên tiếp, về 1 khi đứt, giữ best', () => {
    let s = { current: 0, best: 0, lastDate: null as string | null };
    s = nextStreak(s, '2026-12-30');
    s = nextStreak(s, '2026-12-31');
    s = nextStreak(s, '2027-01-01');
    expect(s).toEqual({ current: 3, best: 3, lastDate: '2027-01-01' });
    expect(nextStreak(s, '2027-01-01')).toBe(s);
    s = nextStreak(s, '2027-01-03');
    expect(s).toEqual({ current: 1, best: 3, lastDate: '2027-01-03' });
    expect(displayedStreak(s, '2027-01-04')).toBe(1);
    expect(displayedStreak(s, '2027-01-05')).toBe(0);
  });

  it('daily: chỉ lượt hoàn thành đầu tiên trong ngày được gửi; thua không tính streak', () => {
    let p = defaultProgress(T);
    const lose = recordDailyResult(p, '2026-12-18', null, T);
    expect(lose.firstCompletion).toBe(false);
    expect(lose.progress.dailyStreak.current).toBe(0);
    const win = recordDailyResult(lose.progress, '2026-12-18', 300000, T);
    expect(win.firstCompletion).toBe(true);
    p = win.progress;
    const again = recordDailyResult(p, '2026-12-18', 200000, T);
    expect(again.firstCompletion).toBe(false);
    expect(again.progress.daily['2026-12-18'].timeMs).toBe(300000);
    expect(again.progress.dailyStreak.current).toBe(1);
  });
});

describe('mergeProgress (SPEC §8.4)', () => {
  it('giao hoán', () => {
    for (const [x, y] of [
      [1, 4],
      [3, 3],
      [0, 6],
    ]) {
      const a = sample(x);
      const b = sample(y);
      expect(mergeProgress(a, b)).toEqual(mergeProgress(b, a));
    }
  });

  it('không mất dữ liệu: hợp màn hoàn thành, best nhỏ hơn, stats lớn hơn, removeAds OR', () => {
    const a = { ...sample(2), entitlements: { removeAds: true } };
    const b = sample(5);
    const m = mergeProgress(a, b);
    for (let i = 1; i <= 5; i++) expect(m.levels[String(i)].completed).toBe(true);
    expect(m.levels['1'].bestTimeMs).toBe(
      Math.min(a.levels['1'].bestTimeMs!, b.levels['1'].bestTimeMs!),
    );
    expect(m.stats.piecesPlaced).toBe(50);
    expect(m.stats.previewsUsed).toBe(5);
    expect(m.entitlements.removeAds).toBe(true);
    expect(Object.keys(m.daily).sort()).toEqual(
      [...Object.keys(a.daily), ...Object.keys(b.daily)].sort(),
    );
  });

  it('gộp với chính nó không đổi; gộp với bản rỗng giữ nguyên', () => {
    const a = sample(4);
    expect(mergeProgress(a, a)).toEqual(a);
    const m = mergeProgress(a, defaultProgress());
    expect(m.levels).toEqual(a.levels);
    expect(m.stats).toEqual(a.stats);
  });

  it('normalizeProgress bổ sung trường thiếu, từ chối dữ liệu sai', () => {
    expect(normalizeProgress(null)).toBeNull();
    expect(normalizeProgress({ schemaVersion: 2, levels: {} })).toBeNull();
    const n = normalizeProgress({ schemaVersion: 1, levels: { '1': { completed: true } } });
    expect(n?.stats.piecesPlaced).toBe(0);
    expect(n?.levels['1'].completed).toBe(true);
  });
});

describe('interstitial (SPEC §9.3)', () => {
  const now = new Date('2026-12-18T10:00:00Z');
  const ready = () => {
    let p = defaultProgress(T);
    for (let i = 1; i <= 6; i++) p = recordLevelWin(p, i, 1, false, T).progress;
    for (let i = 0; i < 3; i++) p = countWinForAds(p);
    return p;
  };

  it('cứ 3 lần thắng hiện 1 lần, cách nhau ≥120 giây', () => {
    let p = ready();
    expect(shouldShowInterstitial(p, now, 'level')).toBe(true);
    p = markInterstitialShown(p, now);
    for (let i = 0; i < 3; i++) p = countWinForAds(p);
    expect(shouldShowInterstitial(p, new Date(now.getTime() + 119_000), 'level')).toBe(false);
    expect(shouldShowInterstitial(p, new Date(now.getTime() + 120_000), 'level')).toBe(true);
  });

  it('không hiện trước khi thắng màn 6, sau daily, hoặc khi đã mua bỏ QC', () => {
    let p = defaultProgress(T);
    for (let i = 0; i < 9; i++) p = countWinForAds(p);
    expect(shouldShowInterstitial(p, now, 'level')).toBe(false);
    expect(shouldShowInterstitial(ready(), now, 'daily')).toBe(false);
    expect(
      shouldShowInterstitial({ ...ready(), entitlements: { removeAds: true } }, now, 'level'),
    ).toBe(false);
  });
});
