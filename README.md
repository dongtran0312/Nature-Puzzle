# Nature Puzzle

Game ghép hình jigsaw chủ đề thiên nhiên cho Android — Expo SDK 58 + TypeScript. Đặc tả đầy đủ: [`docs/SPEC.md`](docs/SPEC.md).

> Trạng thái: **Giai đoạn 1 — Nền móng** (khung app, i18n, theme, interface dịch vụ). Chưa có màn chơi.

## Yêu cầu

- Node.js 22 LTS
- Tài khoản Expo (cho EAS Build) — `npx eas-cli@latest login`
- Điện thoại Android hoặc emulator. **Không dùng Expo Go** (app có module native) — cần development build.

## Chạy khi phát triển

```bash
npm ci
cp .env.example .env.local          # chỉnh nếu cần

# Lần đầu (hoặc khi thêm module native): build dev client và cài lên máy
npx eas-cli@latest build -p android --profile development
#   hoặc build local nếu có Android SDK:  npx expo run:android

npx expo start                      # mở app dev client, quét QR / chọn server
```

## Kiểm tra chất lượng

```bash
npm run check          # lint + typecheck + unit test (giống CI)
npm run format         # prettier
```

## Build

| Mục đích   | Lệnh                                                        | Kết quả           |
| ---------- | ----------------------------------------------------------- | ----------------- |
| Dev client | `npx eas-cli@latest build -p android --profile development` | APK có dev menu   |
| Chơi thử   | `npx eas-cli@latest build -p android --profile preview`     | APK cài trực tiếp |
| Nộp Play   | `npx eas-cli@latest build -p android --profile production`  | AAB               |

Lần đầu chạy EAS: `npx eas-cli@latest init` để gắn `projectId` vào app config (cần đăng nhập).

Không có tài khoản Expo? Đẩy repo lên GitHub rồi chạy tay workflow **Preview APK (no EAS)** trong tab Actions — APK ký bằng debug keystore, chỉ để chơi thử.

## Biến môi trường

Xem `.env.example`. Chỉ biến có tiền tố `EXPO_PUBLIC_` vào bundle. Bản dev luôn dùng ID quảng cáo test.

## Trước khi phát hành

- Đổi package tạm `com.example.naturepuzzle` trong `app.config.ts` (không đổi được sau khi lên Play).
- Xem `docs/DECISIONS.md` cho các điểm cần xác minh (targetSdk, ngôn ngữ mặc định…).
