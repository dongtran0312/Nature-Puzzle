import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/core/i18n';
import { useAppStore } from '@/data/appStore';
import { defaultProgress } from '@/data/progressLogic';

import { HomeScreen } from './home-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn(),
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));

const i18n = initI18n();

function renderHome() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <I18nextProvider i18n={i18n}>
        <HomeScreen />
      </I18nextProvider>
    </SafeAreaProvider>,
  );
}

describe('HomeScreen', () => {
  it('hiện tên app và menu bằng tiếng Việt', async () => {
    await i18n.changeLanguage('vi');
    await renderHome();
    expect(screen.getByText('Nature Puzzle')).toBeTruthy();
    expect(screen.getByText('Chơi tiếp')).toBeTruthy();
    expect(screen.getByText('Chọn chủ đề')).toBeTruthy();
    expect(screen.getByText('Thử thách hôm nay')).toBeTruthy();
  });

  it('chuyển tiếng Anh', async () => {
    await i18n.changeLanguage('en');
    await renderHome();
    expect(screen.getByText('Continue')).toBeTruthy();
    expect(screen.getByText("Today's challenge")).toBeTruthy();
    await act(() => i18n.changeLanguage('vi'));
  });

  beforeEach(() => {
    mockPush.mockClear();
    useAppStore.setState({ progress: defaultProgress('2026-01-01T00:00:00Z'), savedRun: null });
  });

  it('Chơi tiếp mở màn 1 khi chưa chơi gì', async () => {
    await renderHome();
    await fireEvent.press(screen.getByLabelText('Chơi tiếp, Màn 1'));
    expect(mockPush).toHaveBeenCalledWith('/play/1');
  });

  it('thử thách hôm nay khoá cho tới khi thắng màn 5', async () => {
    await renderHome();
    const btn = screen.getByLabelText('Thử thách hôm nay, Thắng màn 5 để mở');
    expect(btn.props.accessibilityState.disabled).toBe(true);
  });

  it('thắng màn 5 thì mở thử thách hôm nay', async () => {
    const p = defaultProgress('2026-01-01T00:00:00Z');
    for (let i = 1; i <= 5; i++) {
      p.levels[String(i)] = { completed: true, bestTimeMs: 1000, plays: 1, firstCompletedAt: null };
    }
    useAppStore.setState({ progress: p });
    await renderHome();
    await fireEvent.press(screen.getByText('Thử thách hôm nay'));
    expect(mockPush).toHaveBeenCalledWith('/daily');
  });

  it('Chơi tiếp ưu tiên lượt chơi dở', async () => {
    useAppStore.setState({
      savedRun: {
        schemaVersion: 1,
        kind: 'level',
        key: '3',
        savedAt: '',
        elapsedMs: 0,
        bonusSec: 0,
        bonusUsed: false,
        previewsUsed: 0,
        previewBonus: 0,
        pieces: [],
      },
    });
    await renderHome();
    await fireEvent.press(screen.getByText('Chơi tiếp'));
    expect(mockPush).toHaveBeenCalledWith('/play/3');
  });
});
