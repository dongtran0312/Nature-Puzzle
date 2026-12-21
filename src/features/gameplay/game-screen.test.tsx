import { fireEvent, screen } from '@testing-library/react-native';

import { getLevel, levelToPuzzle } from '@/data/levelRepository';
import { renderWithProviders } from '@/test-utils';

import { GameScreen } from './game-screen';
import type { GameSession } from './use-game-session';

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
}));
jest.mock('@/game/PuzzleCanvas', () => ({ PuzzleCanvas: () => null }));

let mockSession: Partial<GameSession> = {};
jest.mock('./use-game-session', () => ({ useGameSession: () => mockSession }));

const noop = () => undefined;
function session(over: Partial<GameSession>): Partial<GameSession> {
  return {
    phase: 'playing',
    prepared: null,
    source: null,
    clockMs: 60_000,
    timed: true,
    placed: 0,
    total: 9,
    previewsLeft: 3,
    previewLimit: 3,
    edgeOnly: false,
    result: null,
    canBonus: false,
    pause: noop,
    resume: noop,
    restart: jest.fn(),
    resumeSaved: noop,
    takeTimeBonus: jest.fn(async () => undefined),
    takePreviewBonus: async () => undefined,
    previewIn: () => true,
    previewOut: noop,
    toggleEdgeOnly: noop,
    autoSolve: noop,
    onPick: noop,
    onDrop: noop,
    onRotate: noop,
    ...over,
  };
}

const config = levelToPuzzle(getLevel(5)!, 'vi');

describe('GameScreen', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockBack.mockClear();
  });

  it('hết giờ: hiện hộp thoại với Chơi lại và Thoát (không có +30s khi không xem được QC)', async () => {
    mockSession = session({ phase: 'timeup', clockMs: 0 });
    await renderWithProviders(<GameScreen config={config} />);
    expect(screen.getByTestId('dlg-timeup')).toBeTruthy();
    expect(screen.getByText('Hết giờ')).toBeTruthy();
    expect(screen.queryByText('Xem quảng cáo +30 giây')).toBeNull();
    await fireEvent.press(screen.getByText('Chơi lại'));
    expect(mockSession.restart).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Thoát'));
    expect(mockBack).toHaveBeenCalled();
  });

  it('thắng màn 5 lần đầu: hiện thời gian, kỷ lục, nút Chủ đề mới', async () => {
    mockSession = session({
      phase: 'won',
      result: { timeMs: 83_000, bestMs: 83_000, newBest: true, firstWin: true, submitted: false },
    });
    await renderWithProviders(<GameScreen config={config} />);
    expect(screen.getByTestId('dlg-win')).toBeTruthy();
    expect(screen.getAllByText('1:23').length).toBeGreaterThan(0);
    expect(screen.getByText('Kỷ lục mới!')).toBeTruthy();
    expect(screen.getByText(/Đã mở chủ đề/)).toBeTruthy();
    expect(screen.getByText('Chủ đề mới')).toBeTruthy();
  });

  it('thắng màn thường: nút Màn tiếp chuyển sang màn sau', async () => {
    mockSession = session({
      phase: 'won',
      result: { timeMs: 30_000, bestMs: 25_000, newBest: false, firstWin: false, submitted: false },
    });
    await renderWithProviders(<GameScreen config={levelToPuzzle(getLevel(2)!, 'vi')} />);
    expect(screen.queryByText('Kỷ lục mới!')).toBeNull();
    await fireEvent.press(screen.getByText('Màn tiếp'));
    expect(mockReplace).toHaveBeenCalledWith('/play/3');
  });
});

describe('thumbSize', () => {
  it('giữ đúng tỉ lệ ảnh và cao bằng một mảnh (có kẹp)', () => {
    const { thumbSize } = jest.requireActual('./game-screen') as typeof import('./game-screen');
    // Ảnh 3:4, 5×6 mảnh, màn rộng 390 → một mảnh cao ≈ 81 px, ảnh mẫu cao gấp 1,3.
    const t = thumbSize({ width: 1536, height: 2048, cellH: 2048 / 6 }, 390);
    expect(t.w / t.h).toBeCloseTo(0.75, 1);
    expect(t.h).toBe(Math.round((2048 / 6) * (366 / 1536) * 1.3));
    // 3×3 mảnh: vượt trần → kẹp 146, rộng 110.
    expect(thumbSize({ width: 1536, height: 2048, cellH: 2048 / 3 }, 390)).toEqual({
      w: 110,
      h: 146,
    });
  });
});
