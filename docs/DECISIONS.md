# DECISIONS — các quyết định kỹ thuật nhỏ

Ghi lại theo SPEC §0. Mỗi mục: quyết định · lý do · cách đổi nếu cần.

## D-001 · Expo SDK 58, project tạo từ template `default`

- `create-expo-app@latest` (2026-12-18) cho SDK 58 · React Native 0.88 · React 19.3 · TypeScript 6.0.
- Đã xóa màn hình demo của template (tabs, explore, logo…). Giữ `expo-router`, `@expo/ui`, `expo-image`…
- `reactCompiler` và `typedRoutes` để bật như template.

## D-002 · Cài package khi `api.expo.dev` bị chặn

- Môi trường build của agent không truy cập được `api.expo.dev`, nên `npx expo install` chạy với `EXPO_OFFLINE=1`: phiên bản lấy từ bảng `bundledNativeModules.json` trong chính package `expo` (cùng nguồn sự thật với chế độ online).
- Package không có trong bảng (zustand, i18next, react-i18next, jest…) nhận bản mới nhất từ npm.
- Nên chạy `npx expo install --check` và `npx expo-doctor` một lần trên máy có mạng đầy đủ.

## D-003 · `app.config.ts` thay cho `app.json`

- Cần đọc biến môi trường (`EXPO_PUBLIC_FLAVOR`) để đổi tên app dev/prod và (giai đoạn 6) ID AdMob / Play Games.
- `userInterfaceStyle: light` — game có một bộ màu cố định, không làm dark mode (không có trong SPEC).

## D-004 · `minSdkVersion 24`, `targetSdkVersion 36`

- RN 0.88 mặc định minSdk 24 / targetSdk 36 / compileSdk 37; ghi rõ qua `expo-build-properties` để không bị đổi ngầm khi nâng SDK.
- Google Play yêu cầu app mới/cập nhật nhắm tối thiểu API 35 từ 31/08/2025; theo lịch hằng năm thì từ 31/08/2026 là API 36. Agent **chưa xác minh được trực tuyến** (trang chính sách Play nằm ngoài allowlist mạng) → kiểm tra lại trước khi nộp ở giai đoạn 7.

## D-005 · Chọn ngôn ngữ

- Thứ tự: lựa chọn trong Cài đặt (giai đoạn 4) → ngôn ngữ ưu tiên đầu tiên của máy mà app hỗ trợ (vi/en) → **tiếng Việt**.
- Hệ quả: máy đặt tiếng Pháp/Nhật… sẽ thấy tiếng Việt. Đây là cách hiểu sát chữ "Tiếng Việt mặc định" của SPEC §11. **Cần chủ dự án xác nhận**; nếu muốn ngôn ngữ khác vi rơi về tiếng Anh thì chỉ đổi `DEFAULT_LANGUAGE`/`resolveLanguage` trong `src/core/i18n/language.ts`.
- Dùng `i18next.createInstance()` (không dùng instance toàn cục) để test độc lập và tránh cảnh báo lint.
- Khóa dịch có type (`src/core/i18n/i18next.d.ts`), test đảm bảo vi/en cùng bộ khóa.

## D-006 · Service registry đơn giản

- `src/services/index.ts` giữ một object `Services` (ads, games, billing, audio, store) khởi tạo lười; test thay bằng `overrideServicesForTest`. Không dùng thư viện DI.
- Thêm `NoopAudioService` (SPEC §7.2 chỉ ghi `AudioService.ts`) để app chạy khi chưa có âm thanh. Rung (`haptic`) gộp vào `AudioService` cho gọn — cùng là phản hồi và cùng bị tắt theo Cài đặt.

## D-007 · `jsonStore` tách lớp `FileOps`

- Logic ghi an toàn (.tmp → .bak → move, khôi phục từ .bak) không phụ thuộc thiết bị, test bằng `MemoryFileOps`; `ExpoFileOps` dùng API `File`/`Paths.document` mới của `expo-file-system` SDK 58.
- Các lần ghi cùng một file được xếp hàng nối tiếp; dữ liệu đọc qua `validate` (sai schema coi như hỏng → dùng .bak).
- Cả hai bản đều hỏng → trả `null`, **không xóa** file nào; caller dùng giá trị mặc định nhưng phải tránh ghi đè lên dữ liệu chưa đọc được (xử lý ở `progressRepository`, giai đoạn 4).

## D-008 · Test & chất lượng code

- Jest preset `jest-expo/android` (bản đầu chỉ có Android). RNTL v14: `render` là async → luôn `await`.
- TypeScript 6 không tự nạp `@types/*` → `tsconfig.compilerOptions.types = ["jest", "node"]`.
- ESLint `eslint-config-expo` + `eslint-plugin-prettier`; CI chạy lint, prettier --check, tsc, jest.

## D-009 · Bản APK preview

- Cách chính: `npx eas-cli@latest build -p android --profile preview` (cần tài khoản Expo).
- Phụ: workflow GitHub Actions `preview-apk.yml` (chạy tay) build APK bằng Gradle, ký debug keystore — chỉ để chơi thử, không cần tài khoản Expo.
- `eas.json`: `appVersionSource: remote`, production `autoIncrement` versionCode.

## D-010 · EAS build qua GitHub Actions, tự tra Project ID

- Project trên expo.dev thuộc team `dongtran031293s-team` → `owner` trong `app.config.ts`.
- Workflow `eas-build.yml` chỉ cần secret `EXPO_TOKEN`. Lần đầu nó gọi GraphQL `app.byFullName("@dongtran031293s-team/nature-puzzle")` để lấy Project ID, ghi vào `app.config.ts` và commit lại (`[skip ci]`). ID phải nằm trong repo vì máy build EAS đọc lại file config.
- `eas build --non-interactive` tự sinh keystore Android trên server EAS ở lần build đầu (đã kiểm tra mã nguồn eas-cli: `CreateKeystore` → `generateRandomKeystoreAsync`).
