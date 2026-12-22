import { fireEvent, screen } from '@testing-library/react-native';

import { useAppStore } from '@/data/appStore';
import { defaultProgress } from '@/data/progressLogic';
import { renderWithProviders } from '@/test-utils';

import { LevelsScreen } from '../levels/levels-screen';
import { ThemesScreen } from './themes-screen';
import { getTheme } from '@/data/levelRepository';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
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

describe('ThemesScreen', () => {
  beforeEach(() => mockPush.mockClear());

  it('chỉ chủ đề đầu mở khi chưa chơi; chủ đề sau hiện ổ khoá + gợi ý', async () => {
    useAppStore.setState({ progress: won([]), justUnlockedTheme: null });
    await renderWithProviders(<ThemesScreen />);
    const first = screen.getByTestId('theme-forest');
    const second = screen.getByTestId('theme-river');
    expect(first.props.accessibilityState.disabled).toBe(false);
    expect(second.props.accessibilityState.disabled).toBe(true);
    expect(screen.getAllByText(/Treo đủ tranh ở .+ để mở/).length).toBeGreaterThan(0);
    expect(screen.getByText('Ngôi nhà của ông')).toBeTruthy();
    await fireEvent.press(first);
    expect(mockPush).toHaveBeenCalledWith('/themes/forest');
  });

  it('thắng màn 5 thì chủ đề thứ hai mở', async () => {
    useAppStore.setState({ progress: won([1, 2, 3, 4, 5]), justUnlockedTheme: null });
    await renderWithProviders(<ThemesScreen />);
    expect(screen.getByTestId('theme-river').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByText('Đã sáng đèn · có thư của ông')).toBeTruthy();
    expect(screen.getByText('5/50 tranh')).toBeTruthy();
  });
});

describe('LevelsScreen', () => {
  it('hiện thời gian tốt nhất, màn kế mở, màn sau khoá', async () => {
    useAppStore.setState({ progress: won([1]) });
    await renderWithProviders(<LevelsScreen theme={getTheme('forest')!} />);
    expect(screen.getByText('✓ Tốt nhất 1:05')).toBeTruthy();
    expect(screen.getByTestId('level-2').props.accessibilityState.disabled).toBe(false);
    expect(screen.getByTestId('level-3').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Phòng khách')).toBeTruthy();
    expect(screen.getByTestId('room-letter').props.accessibilityState.disabled).toBe(true);
  });

  it('treo đủ 5 tranh: phòng sáng đèn và mở được thư của ông (D-036)', async () => {
    useAppStore.setState({ progress: won([1, 2, 3, 4, 5]) });
    await renderWithProviders(<LevelsScreen theme={getTheme('forest')!} />);
    expect(screen.getByText('Phòng đã sáng đèn')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('room-letter'));
    expect(screen.getByTestId('dlg-letter')).toBeTruthy();
  });
});
