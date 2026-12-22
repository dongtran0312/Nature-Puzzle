import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';

import { useAppStore } from '@/data/appStore';
import { defaultProgress } from '@/data/progressLogic';
import { defaultSettings } from '@/data/progressRepository';
import { renderWithProviders } from '@/test-utils';

import { HouseScreen } from './house-screen';
import { zoomFor } from './houseLayout';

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

async function layout() {
  await fireEvent(screen.getByTestId('house-area'), 'layout', {
    nativeEvent: { layout: { width: 360, height: 520 } },
  });
}

describe('HouseScreen (D-037)', () => {
  beforeEach(() => mockPush.mockClear());

  it('chỉ phòng đầu mở khi chưa chơi; phòng khoá báo cần treo đủ tranh ở phòng trước', async () => {
    useAppStore.setState({
      progress: won([]),
      settings: defaultSettings(),
      justUnlockedTheme: null,
    });
    await renderWithProviders(<HouseScreen />);
    await layout();
    expect(screen.getByText('Ngôi nhà của ông')).toBeTruthy();
    expect(screen.getByTestId('theme-forest').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByTestId('theme-river').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('theme-river'));
    expect(screen.getByText('Treo đủ tranh ở Phòng khách để mở')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('theme-forest'));
    expect(screen.getByTestId('room-panel')).toBeTruthy();
    expect(screen.getByText('Ghép tranh tiếp: Lối mòn rừng phong đỏ')).toBeTruthy();
  });

  it('vào thẳng một phòng: màn kế mở, màn sau khoá', async () => {
    useAppStore.setState({ progress: won([1]), settings: defaultSettings() });
    await renderWithProviders(<HouseScreen focus="forest" />);
    await layout();
    expect(screen.getByTestId('level-2').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByTestId('level-3').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Phòng khách')).toBeTruthy();
  });

  it('treo bức tranh thứ 5: lưu vào danh sách treo và hiện thư của ông', async () => {
    useAppStore.setState({
      progress: won([1, 2, 3, 4, 5]),
      settings: { ...defaultSettings(), hung: [1, 2, 3, 4] },
    });
    await renderWithProviders(<HouseScreen focus="forest" />);
    await layout();
    expect(screen.getByTestId('drag-5')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('btn-hang'));
    expect(useAppStore.getState().settings.hung).toEqual([1, 2, 3, 4, 5]);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 600));
    });
    await waitFor(() => expect(screen.getByTestId('dlg-letter')).toBeTruthy());
  });
});

describe('zoomFor', () => {
  it('đưa tâm phòng về giữa khung nhìn', () => {
    const z = zoomFor([0, 0, 400, 520], 1, 400, 520, 0);
    expect(z.k).toBeCloseTo(1);
    expect(z.tx).toBeCloseTo(0);
    expect(z.ty).toBeCloseTo(0);
    const r = zoomFor([0, 0, 100, 100], 1, 400, 520, 0);
    expect(r.k).toBe(4);
    expect(r.tx).toBeCloseTo((200 - 50) * 4);
  });
});
