import { dailyToPuzzle } from './daily-config';

const labels = { title: 'Thử thách hôm nay', offline: 'Ngoại tuyến' };

describe('dailyToPuzzle', () => {
  it('ảnh dự phòng ngoại tuyến: không +30s, không gửi điểm, seed = YYYYMMDD', () => {
    const c = dailyToPuzzle(
      '2026-12-18',
      { kind: 'fallback', index: 3, offline: true, submitScore: false },
      'vi',
      labels,
    );
    expect(c).toMatchObject({
      kind: 'daily',
      key: '2026-12-18',
      seed: 20261218,
      cols: 6,
      rows: 8,
      rotation: false,
      timeLimitSec: 480,
      previewLimit: 2,
      ghostOpacity: 0,
      allowTimeBonus: false,
      daily: { date: '2026-12-18', offline: true, submitScore: false },
      title: 'Thử thách hôm nay',
    });
  });

  it('ảnh từ manifest dùng tiêu đề + thông số ghi đè', () => {
    const c = dailyToPuzzle(
      '2026-12-18',
      {
        kind: 'remote',
        uri: 'file:///daily/2026-12-18.img',
        offline: false,
        submitScore: true,
        entry: {
          date: '2026-12-18',
          imageUrl: 'https://x/y',
          sha256: 'a'.repeat(64),
          title: { vi: 'Hồ', en: 'Lake' },
          cols: 7,
        },
      },
      'en',
      labels,
    );
    expect(c.title).toBe('Lake');
    expect(c.cols).toBe(7);
    expect(c.image).toBe('file:///daily/2026-12-18.img');
    expect(c.daily?.submitScore).toBe(true);
  });
});
