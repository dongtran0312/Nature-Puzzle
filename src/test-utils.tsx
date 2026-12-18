import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { initI18n } from '@/core/i18n';

export const testI18n = initI18n();

/** Render kèm SafeArea + i18n (tiếng Việt). */
export function renderWithProviders(ui: ReactElement) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}>
      <I18nextProvider i18n={testI18n}>{ui}</I18nextProvider>
    </SafeAreaProvider>,
  );
}
