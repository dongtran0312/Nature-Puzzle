import type { ConfigContext, ExpoConfig } from 'expo/config';

// Package tạm theo SPEC §1 — PHẢI đổi trước khi phát hành (không đổi được sau khi lên Play).
const ANDROID_PACKAGE = 'com.example.naturepuzzle';

// ID project EAS (không phải bí mật) — điền vào đây sau khi tạo project trên expo.dev.
// Phải viết cứng trong repo: máy build của EAS đọc lại file này và không có biến môi trường của GitHub.
const EAS_PROJECT_ID = 'b7dba23c-4353-4191-82ba-5884c343d941';

const flavor = process.env.EXPO_PUBLIC_FLAVOR === 'prod' ? 'prod' : 'dev';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: flavor === 'prod' ? 'Nature Puzzle' : 'Nature Puzzle (dev)',
  slug: 'nature-puzzle',
  // Project nằm trong team trên expo.dev, không phải tài khoản cá nhân.
  owner: 'dongtran031293s-team',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'naturepuzzle',
  userInterfaceStyle: 'light',
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#E8F5E9',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#E8F5E9',
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
    'expo-audio',
    'expo-localization',
    [
      'expo-build-properties',
      {
        android: {
          // Xem docs/DECISIONS.md (D-004)
          minSdkVersion: 24,
          targetSdkVersion: 36,
        },
      },
    ],
    // Giai đoạn 6: config plugin của react-native-google-mobile-ads và modules/play-games.
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    flavor,
    ...(EAS_PROJECT_ID ? { eas: { projectId: EAS_PROJECT_ID } } : {}),
  },
});
