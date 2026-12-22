import type { ConfigContext, ExpoConfig } from 'expo/config';
import { withGradleProperties } from 'expo/config-plugins';

// Package chính thức (studio anhbanmai). KHÔNG đổi nữa: Play khoá package sau lần tải lên đầu tiên.
const ANDROID_PACKAGE = 'com.anhbanmai.naturepuzzle';

// ID project EAS (không phải bí mật) — điền vào đây sau khi tạo project trên expo.dev.
// Phải viết cứng trong repo: máy build của EAS đọc lại file này và không có biến môi trường của GitHub.
const EAS_PROJECT_ID = 'b7dba23c-4353-4191-82ba-5884c343d941';

// https://developers.google.com/admob/android/test-ads — app ID mẫu dùng cho ID quảng cáo test.
const ADMOB_SAMPLE_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

const flavor = process.env.EXPO_PUBLIC_FLAVOR === 'prod' ? 'prod' : 'dev';

// Kênh EAS Update mà bản build native nghe. Build trên EAS lấy kênh từ eas.json (ghi đè giá trị này);
// build trên GitHub đặt qua biến EXPO_UPDATES_CHANNEL (bản cho điện thoại thử = "test"). Xem D-023.
const UPDATES_CHANNEL = process.env.EXPO_UPDATES_CHANNEL || 'production';

// Build release trên EAS hết RAM (R8 + biên dịch C++ song song) → Gradle daemon bị tắt. Xem D-021.
const GRADLE_PROPS: Record<string, string> = {
  'org.gradle.jvmargs': '-Xmx3072m -XX:MaxMetaspaceSize=1024m',
  'org.gradle.workers.max': '2',
};
const withGradleHeap = (c: ExpoConfig) =>
  withGradleProperties(c, (mod) => {
    mod.modResults = mod.modResults.filter(
      (p) => !(p.type === 'property' && p.key in GRADLE_PROPS),
    );
    for (const [key, value] of Object.entries(GRADLE_PROPS)) {
      mod.modResults.push({ type: 'property', key, value });
    }
    return mod;
  });

export default ({ config }: ConfigContext): ExpoConfig =>
  withGradleHeap({
    ...config,
    name: flavor === 'prod' ? 'Nature Puzzle' : 'Nature Puzzle (dev)',
    slug: 'nature-puzzle',
    // Project nằm trong team trên expo.dev, không phải tài khoản cá nhân.
    owner: 'dongtran031293s-team',
    version: '0.2.0',
    // Bản cập nhật OTA chỉ tới build cùng version. Đổi phần native (thư viện, quyền, icon…) thì tăng version. D-023.
    runtimeVersion: { policy: 'appVersion' },
    updates: {
      url: `https://u.expo.dev/${EAS_PROJECT_ID}`,
      requestHeaders: { 'expo-channel-name': UPDATES_CHANNEL },
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
    orientation: 'portrait',
    icon: './assets/images/icon.png',
    scheme: 'naturepuzzle',
    userInterfaceStyle: 'light',
    android: {
      package: ANDROID_PACKAGE,
      adaptiveIcon: {
        backgroundColor: '#7E57C2',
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
          backgroundColor: '#7E57C2',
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
            // Chỉ ABI của điện thoại thật: build EAS 4 ABI bị hết RAM, AAB cũng nhỏ hơn. Xem D-021.
            buildArchs: ['armeabi-v7a', 'arm64-v8a'],
            // Tắt R8: trên máy EAS miễn phí R8 làm hết RAM. Bật lại nếu dùng máy build lớn. Xem D-021.
            enableMinifyInReleaseBuilds: false,
            enableShrinkResourcesInReleaseBuilds: false,
            // R8 (bật mặc định ở bản release) xoá constructor của *_Impl mà Room tạo bằng reflection
            // → WorkManager (kéo vào bởi SDK quảng cáo) sập khi mở app. Xem docs/DECISIONS.md D-019.
            extraProguardRules: [
              '-keep class * extends androidx.room.RoomDatabase { <init>(); }',
              '-keep class androidx.work.impl.WorkDatabase_Impl { *; }',
            ].join('\n'),
          },
        },
      ],
      [
        'react-native-google-mobile-ads',
        {
          // App ID mẫu công khai của Google khi chưa có ID thật (không phải bí mật, chỉ dùng thử).
          androidAppId: process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID || ADMOB_SAMPLE_APP_ID,
          delayAppMeasurementInit: true,
        },
      ],
      // Play Games Services v2: APP_ID lấy ở Play Console (docs/play_games_setup.md). Trống → bỏ qua.
      ['./modules/play-games/app.plugin.js', { appId: process.env.EXPO_PUBLIC_PGS_APP_ID ?? '' }],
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
