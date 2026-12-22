import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { useAppStore } from '@/data/appStore';
import { defaultProgress } from '@/data/progressLogic';
import { defaultSettings } from '@/data/progressRepository';
import { renderWithProviders } from '@/test-utils';

import { HouseScreen } from './house-screen';
import { thumbKey } from './house3d-view';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
}));

function won(ids: number[]) {
  const p = defaultProgress('2026-01-01T00:00:00Z');
  for (const id of ids) {
    p.levels[String(id)] = {
      completed: true,
      bestTimeMs: 65_000,
      plays: 1,
      firstCompletedAt: null,
    };
  }
  return p;
}

// Giả lập tin nhắn từ cảnh 3D (WebView được mock trong jest.setup).
async function fromScene(msg: object) {
  await fireEvent(screen.getByTestId('house-3d'), 'message', {
    nativeEvent: { data: JSON.stringify(msg) },
  });
}

describe('HouseScreen 3D (D-038)', () => {
  beforeEach(() => mockPush.mockClear());

  it('chạm phòng khoá báo cần treo đủ tranh ở phòng trước; chạm phòng mở thì vào phòng', async () => {
    useAppStore.setState({
      progress: won([]),
      settings: defaultSettings(),
      justUnlockedTheme: null,
    });
    await renderWithProviders(<HouseScreen />);
    expect(screen.getByText('Ngôi nhà của ông')).toBeTruthy();
    await fromScene({ type: 'ready' });
    await fromScene({ type: 'room', id: 'river' });
    expect(screen.getByText('Treo đủ tranh ở Phòng khách để mở')).toBeTruthy();
    expect(screen.queryByTestId('room-panel')).toBeNull();
    await fromScene({ type: 'room', id: 'forest' });
    expect(screen.getByTestId('room-panel')).toBeTruthy();
    expect(screen.getByText('Ghép tranh tiếp: Lối mòn rừng phong đỏ')).toBeTruthy();
  });

  it('nút vào phòng đang chơi; chạm khung màn kế thì vào chơi, khung sau thì nhắc', async () => {
    useAppStore.setState({ progress: won([1]), settings: defaultSettings() });
    await renderWithProviders(<HouseScreen />);
    await fireEvent.press(screen.getByTestId('room-current'));
    expect(screen.getByText('Phòng khách')).toBeTruthy();
    await fromScene({ type: 'frame', id: 'forest', i: 1 });
    expect(mockPush).toHaveBeenCalledWith('/play/2');
    await fromScene({ type: 'frame', id: 'forest', i: 2 });
    expect(screen.getByText(/Khung này dành cho tranh sau/)).toBeTruthy();
  });

  it('chạm khung sáng treo tranh vừa ghép', async () => {
    useAppStore.setState({ progress: won([1, 2]), settings: { ...defaultSettings(), hung: [1] } });
    await renderWithProviders(<HouseScreen focus="forest" />);
    expect(screen.getByTestId('pending-2')).toBeTruthy();
    await fromScene({ type: 'frame', id: 'forest', i: 1 });
    expect(useAppStore.getState().settings.hung).toEqual([1, 2]);
  });

  it('treo bức tranh thứ 5: lưu vào danh sách treo và hiện thư của ông', async () => {
    useAppStore.setState({
      progress: won([1, 2, 3, 4, 5]),
      settings: { ...defaultSettings(), hung: [1, 2, 3, 4] },
    });
    await renderWithProviders(<HouseScreen focus="forest" />);
    await fireEvent.press(screen.getByTestId('btn-hang'));
    expect(useAppStore.getState().settings.hung).toEqual([1, 2, 3, 4, 5]);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    await waitFor(() => expect(screen.getByTestId('dlg-letter')).toBeTruthy());
  });
});

describe('thumbKey', () => {
  it('lấy khoá ảnh thu nhỏ từ đường dẫn ảnh màn', () => {
    expect(thumbKey('images/themes/forest/1.webp')).toBe('forest/1');
  });
});
