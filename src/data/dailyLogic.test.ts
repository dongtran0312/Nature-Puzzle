import {
  bytesToHex,
  dailyParams,
  datesToEvict,
  datesToPrefetch,
  fallbackIndex,
  parseManifest,
  resolveDailySource,
} from './dailyLogic';

const SHA = 'a'.repeat(64);
const entry = (date: string, extra: object = {}) => ({
  date,
  imageUrl: `https://cdn.example.com/daily/${date}.webp`,
  sha256: SHA,
  title: { vi: 'Hồ', en: 'Lake' },
  ...extra,
});

describe('dailyParams', () => {
  it('mặc định 6×8, không xoay, 8 phút, 2 lượt xem, không ảnh mờ', () => {
    expect(dailyParams()).toEqual({
      cols: 6,
      rows: 8,
      rotation: false,
      timeLimitSec: 480,
      previewLimit: 2,
      ghostOpacity: 0,
    });
  });
  it('manifest ghi đè trường hợp lệ, bỏ qua trường sai', () => {
    const p = dailyParams({
      ...entry('2026-01-01'),
      cols: 7,
      rows: 99,
      rotation: true,
      timeLimitSec: -5,
    });
    expect(p).toMatchObject({ cols: 7, rows: 8, rotation: true, timeLimitSec: 480 });
  });
});

describe('fallbackIndex', () => {
  it('= seed YYYYMMDD % 14', () => {
    expect(fallbackIndex('2026-12-18')).toBe(20261218 % 14);
    for (let d = 1; d <= 28; d++) {
      const i = fallbackIndex(`2026-02-${String(d).padStart(2, '0')}`);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(14);
    }
  });
});

describe('parseManifest', () => {
  it('giữ mục hợp lệ, bỏ mục hỏng / http / sai sha', () => {
    const m = parseManifest({
      schemaVersion: 1,
      entries: [
        entry('2026-01-01'),
        entry('2026-01-02', { imageUrl: 'http://x/y.webp' }),
        entry('2026-01-03', { sha256: 'xyz' }),
        { date: 'bad' },
        entry('2026-01-04', { sha256: SHA.toUpperCase() }),
      ],
    });
    expect(m?.entries.map((e) => e.date)).toEqual(['2026-01-01', '2026-01-04']);
    expect(m?.entries[1].sha256).toBe(SHA);
  });
  it('schema sai → null', () => {
    expect(parseManifest({ schemaVersion: 2, entries: [] })).toBeNull();
    expect(parseManifest('x')).toBeNull();
  });
});

describe('resolveDailySource', () => {
  const m = parseManifest({ schemaVersion: 1, entries: [entry('2026-01-01')] });
  it('có ảnh cache đúng ngày → remote, gửi điểm', () => {
    expect(resolveDailySource('2026-01-01', m, false, 'file:///a.webp')).toMatchObject({
      kind: 'remote',
      offline: false,
      submitScore: true,
    });
  });
  it('manifest mới không có ngày → dự phòng nhưng vẫn gửi điểm', () => {
    expect(resolveDailySource('2026-01-05', m, true, null)).toMatchObject({
      kind: 'fallback',
      offline: false,
      submitScore: true,
    });
  });
  it('không mạng, không cache → ngoại tuyến, không gửi điểm', () => {
    expect(resolveDailySource('2026-01-01', m, false, null)).toMatchObject({
      kind: 'fallback',
      offline: true,
      submitScore: false,
    });
    expect(resolveDailySource('2026-01-01', null, false, null).offline).toBe(true);
  });
  it('manifest có ngày nhưng tải ảnh lỗi → ngoại tuyến', () => {
    expect(resolveDailySource('2026-01-01', m, true, null).offline).toBe(true);
  });
});

describe('cache', () => {
  it('tải sẵn hôm nay + ngày mai', () => {
    expect(datesToPrefetch('2026-12-31')).toEqual(['2026-12-31', '2027-01-01']);
  });
  it('giữ tối đa 7 ảnh, xoá ngày cũ nhất trước', () => {
    const cached = [
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
      '2026-01-05',
      '2026-01-06',
      '2026-01-07',
      '2026-01-08',
      '2026-01-09',
    ];
    expect(datesToEvict(cached, '2026-01-08')).toEqual(['2026-01-01', '2026-01-02']);
    expect(datesToEvict(cached.slice(0, 3), '2026-01-08')).toEqual([]);
  });
  it('bytesToHex', () => {
    expect(bytesToHex(new Uint8Array([0, 15, 255]).buffer)).toBe('000fff');
  });
});
