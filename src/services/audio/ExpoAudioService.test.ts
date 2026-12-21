import { ExpoAudioService, FADE_MS, fadeAt } from './ExpoAudioService';

type FakePlayer = {
  isLoaded: boolean;
  volume: number;
  loop: boolean;
  playing: boolean;
  src: number;
  play: jest.Mock;
  pause: jest.Mock;
  remove: jest.Mock;
  seekTo: jest.Mock;
};
const created: FakePlayer[] = [];

jest.mock('expo-audio', () => ({
  setAudioModeAsync: () => Promise.resolve(),
  createAudioPlayer: (src: number) => {
    const p: FakePlayer = {
      isLoaded: true,
      volume: 1,
      loop: false,
      playing: false,
      src,
      play: jest.fn(() => (p.playing = true)),
      pause: jest.fn(() => (p.playing = false)),
      remove: jest.fn(),
      seekTo: jest.fn(() => Promise.resolve()),
    };
    created.push(p);
    return p;
  },
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 's', Warning: 'w' },
}));

const music = Object.fromEntries(
  [
    'menu',
    'forest',
    'river',
    'mountain',
    'sea',
    'waterfall',
    'flowers',
    'desert',
    'snow',
    'cave',
    'aurora',
  ].map((k, i) => [k, i + 1]),
) as never;
const sfx = Object.fromEntries(
  ['pickup', 'snap', 'drop', 'rotate', 'preview', 'tick', 'win', 'lose', 'unlock', 'button'].map(
    (k, i) => [k, 100 + i],
  ),
) as never;

describe('fadeAt', () => {
  it('nội suy tuyến tính và kẹp biên', () => {
    expect(fadeAt(0, 1, 0, 4)).toBe(0);
    expect(fadeAt(0, 1, 2, 4)).toBe(0.5);
    expect(fadeAt(1, 0, 9, 4)).toBe(0);
  });
});

describe('ExpoAudioService', () => {
  beforeEach(() => {
    created.length = 0;
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('chuyển bài: fade-in bài mới, fade-out rồi giải phóng bài cũ', () => {
    const a = new ExpoAudioService({ music, sfx });
    a.setMusicVolume(0.5);
    a.playMusic('menu');
    const menu = created[0];
    expect(menu.loop).toBe(true);
    jest.advanceTimersByTime(FADE_MS);
    expect(menu.volume).toBeCloseTo(0.5);

    a.playMusic('menu'); // cùng bài → không tạo player mới
    expect(created).toHaveLength(1);

    a.playMusic('forest');
    const forest = created[1];
    jest.advanceTimersByTime(FADE_MS);
    expect(forest.volume).toBeCloseTo(0.5);
    expect(menu.volume).toBe(0);
    expect(menu.remove).toHaveBeenCalled();
  });

  it('vào nền thì dừng nhạc, quay lại thì phát tiếp; không phát sfx khi ở nền', () => {
    const a = new ExpoAudioService({ music, sfx });
    a.playMusic('sea');
    const p = created[0];
    a.onAppBackground();
    expect(p.playing).toBe(false);
    a.playSfx('snap');
    expect(created).toHaveLength(1);
    a.onAppForeground();
    expect(p.playing).toBe(true);
  });

  it('âm lượng hiệu ứng 0 thì không phát', () => {
    const a = new ExpoAudioService({ music, sfx });
    a.setSfxVolume(0);
    a.playSfx('win');
    expect(created).toHaveLength(0);
    a.setSfxVolume(0.7);
    a.playSfx('win');
    expect(created[0].volume).toBe(0.7);
    expect(created[0].play).toHaveBeenCalled();
  });
});
