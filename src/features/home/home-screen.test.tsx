import { render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/core/i18n';

import { HomeScreen } from './home-screen';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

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
    await i18n.changeLanguage('vi');
  });

  it('nút có accessibilityLabel', async () => {
    await renderHome();
    expect(screen.getByLabelText('Cài đặt, Sắp có')).toBeTruthy();
  });
});
