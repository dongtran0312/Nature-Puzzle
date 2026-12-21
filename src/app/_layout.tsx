import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { I18nextProvider } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { UpdateBanner } from '@/components/update-banner';
import { changeLanguage, initI18n } from '@/core/i18n';
import { colors } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { getServices } from '@/services';
import { applyAudioSettings } from '@/services/audio/AudioService';
import { requestCloudSync, syncNow } from '@/services/sync/cloudSync';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const i18n = initI18n();

export default function RootLayout() {
  const ready = useAppStore((s) => s.ready);

  useEffect(() => {
    useAppStore
      .getState()
      .init()
      .then(() => {
        const { settings } = useAppStore.getState();
        if (settings.language) void changeLanguage(settings.language);
        applyAudioSettings(getServices().audio, settings);
      })
      .finally(() => SplashScreen.hideAsync().catch(() => undefined));
  }, []);

  // Play Games và AdMob khởi tạo SAU khi màn hình chính đã hiện (SPEC §11).
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(async () => {
      const { ads, games } = getServices();
      ads.setRemoveAds(useAppStore.getState().progress.entitlements.removeAds);
      await ads.initialize().catch(() => undefined);
      if (games.available) {
        await games.signIn().catch(() => false);
        await syncNow();
      }
    }, 800);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') requestCloudSync('foreground');
      else if (st === 'background') requestCloudSync('background');
    });
    return () => {
      clearTimeout(t);
      sub.remove();
    };
  }, [ready]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <I18nextProvider i18n={i18n}>
          <StatusBar style="dark" />
          {ready ? (
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: 'fade',
              }}
            />
          ) : null}
          {ready ? <UpdateBanner /> : null}
        </I18nextProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
