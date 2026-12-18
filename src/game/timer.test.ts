import {
  addBonus,
  computeTimeLimitSec,
  createTimer,
  elapsedMs,
  formatClock,
  isTimeUp,
  pauseTimer,
  remainingMs,
  startTimer,
} from './timer';

describe('computeTimeLimitSec (SPEC §4.2)', () => {
  it('ví dụ trong spec', () => {
    expect(computeTimeLimitSec(24, 11, false)).toBe(270); // màn 16
    expect(computeTimeLimitSec(96, 7, true)).toBe(810); // màn 50
  });
  it('không giới hạn khi không có giây/mảnh', () => {
    expect(computeTimeLimitSec(25, null, false)).toBe(0);
  });
  it('làm tròn lên bội số 10, giá trị chẵn giữ nguyên', () => {
    expect(computeTimeLimitSec(20, 12, false)).toBe(240);
    expect(computeTimeLimitSec(42, 8.5, true)).toBe(430); // 428.4
    expect(computeTimeLimitSec(48, 8, true)).toBe(470); // 460.8
  });
});

describe('timer', () => {
  it('đếm, tạm dừng, chạy tiếp', () => {
    let t = createTimer(60);
    t = startTimer(t, 1000);
    expect(elapsedMs(t, 11000)).toBe(10000);
    t = pauseTimer(t, 11000);
    expect(elapsedMs(t, 99999)).toBe(10000);
    t = startTimer(t, 20000);
    expect(elapsedMs(t, 25000)).toBe(15000);
    expect(remainingMs(t, 25000)).toBe(45000);
  });
  it('hết giờ và +30 giây', () => {
    let t = startTimer(createTimer(10), 0);
    expect(isTimeUp(t, 9999)).toBe(false);
    expect(isTimeUp(t, 10000)).toBe(true);
    t = addBonus(t, 30);
    expect(isTimeUp(t, 10000)).toBe(false);
    expect(remainingMs(t, 10000)).toBe(30000);
  });
  it('không giới hạn', () => {
    const t = startTimer(createTimer(0), 0);
    expect(remainingMs(t, 1e9)).toBe(Infinity);
    expect(isTimeUp(t, 1e9)).toBe(false);
    expect(addBonus(t, 30).limitMs).toBe(0);
  });
  it('formatClock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(61999)).toBe('1:01');
    expect(formatClock(9001, true)).toBe('0:10');
  });
});
