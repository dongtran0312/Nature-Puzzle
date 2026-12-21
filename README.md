# Nature Puzzle

Game ghép hình jigsaw chủ đề thiên nhiên cho Android, viết bằng Expo SDK 58 và TypeScript. Đặc tả đầy đủ ở [`docs/SPEC.md`](docs/SPEC.md), các quyết định kỹ thuật ở [`docs/DECISIONS.md`](docs/DECISIONS.md).

Đã có:

- 50 màn trong 10 chủ đề. Kéo thả, xoay mảnh, đồng hồ, xem ảnh mẫu, ảnh mờ, zoom/pan từ 48 mảnh trở lên, lưu lượt chơi dở.
- Thử thách hàng ngày: lấy ảnh qua manifest, có ảnh dự phòng khi ngoại tuyến, có streak.
- Play Games Services v2: đăng nhập, 2 bảng xếp hạng, 12 thành tích, Saved Games có gộp tiến độ.
- AdMob + UMP (form đồng ý), dùng ID test ở bản dev.
- Âm thanh: nhạc theo chủ đề và hiệu ứng (CC0, tự sinh). Có rung, hiệu ứng thắng theo chủ đề, hoạt cảnh mở khóa chủ đề.
- Hai ngôn ngữ: tiếng Việt và tiếng Anh.

> **Ảnh hiện tại là placeholder** do chương trình sinh ra. Trước khi phát hành, thay bằng ảnh thật (xem mục "Thay nội dung").

## Yêu cầu

- Node.js 22 LTS.
- Tài khoản Expo để dùng EAS Build (`npx eas-cli@latest login`).
- Máy Android hoặc emulator. **Không dùng Expo Go**, vì app có module native. Cần development build.

## Chạy khi phát triển

```bash
npm ci
cp .env.example .env.local          # chỉnh nếu cần (EXPO_PUBLIC_DEBUG_UNLOCK_ALL=true để mở hết màn)

# Lần đầu, hoặc mỗi khi thêm/sửa module native (modules/play-games, thư viện mới):
npx eas-cli@latest build -p android --profile development
#   hoặc build local nếu có Android SDK:  npx expo run:android

npx expo start                      # mở app dev client rồi chọn server
```

## Kiểm tra chất lượng

```bash
npm run check          # lint + prettier --check + typecheck + jest (giống CI)
npm run check:assets   # ảnh WebP < 600 KB, nhạc < 1,5 MB, đủ file cho 50 màn
npm run format         # prettier --write
maestro test .maestro/ # E2E trên emulator (cài APK flavor dev trước)
```

## Build

| Mục đích                          | Lệnh                                                           | Kết quả                                                                   |
| --------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Dev client                        | `npx eas-cli@latest build -p android --profile development`    | APK có dev menu                                                           |
| Chơi thử                          | `npx eas-cli@latest build -p android --profile preview`        | APK cài trực tiếp                                                         |
| Nộp Play                          | `npx eas-cli@latest build -p android --profile production`     | AAB (`prod` flavor)                                                       |
| Thử bản Play                      | `npx eas-cli@latest build -p android --profile production-apk` | APK `prod`, cùng keystore, cài thẳng                                      |
| AAB nộp Play (không tốn lượt EAS) | GitHub → Actions → **Production AAB (no EAS)** → Run workflow  | Cần secrets keystore, xem đầu file `.github/workflows/production-aab.yml` |

Build trên GitHub (tab **Actions**, chạy tay):

- **EAS Build (Android)**: chọn profile. Cần secret `EXPO_TOKEN` trong repo.
- **Preview APK (no EAS)**: build bằng Gradle, ký bằng debug keystore. Dùng để chơi thử và kiểm tra phần native biên dịch được. **Không** dùng bản này để phát hành.

EAS tự tạo và giữ keystore Android ở lần build đầu. Hãy tải bản sao lưu về bằng `npx eas-cli@latest credentials -p android` và cất ở nơi an toàn, **không commit**.

## Đặt ID thật (bản production)

Mọi ID đều lấy từ biến môi trường `EXPO_PUBLIC_*` (danh sách đầy đủ trong `.env.example`). Với EAS, khai báo chúng ở expo.dev → project → **Environment variables** cho môi trường `production` (và `preview` nếu muốn thử). Không ghi ID vào repo.

| Nhóm       | Biến                                                                                    | Hướng dẫn                                                                    |
| ---------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| AdMob      | `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID`, `…_BANNER_ID`, `…_INTERSTITIAL_ID`, `…_REWARDED_ID` | AdMob → Apps → Ad units. Bản dev luôn dùng TestIds.                          |
| Play Games | `EXPO_PUBLIC_PGS_APP_ID`, `EXPO_PUBLIC_PGS_LB_*`, `EXPO_PUBLIC_PGS_ACH_*`               | [`docs/play_games_setup.md`](docs/play_games_setup.md)                       |
| Daily      | `EXPO_PUBLIC_DAILY_BASE_URL`                                                            | [`docs/daily_manifest.md`](docs/daily_manifest.md)                           |
| Chính sách | `EXPO_PUBLIC_PRIVACY_POLICY_URL`                                                        | Host [`docs/privacy_policy.md`](docs/privacy_policy.md) (ví dụ GitHub Pages) |

Website miễn phí: một site Firebase Hosting (`<tên>.web.app`) chứa được cả chính sách bảo mật, `app-ads.txt` (ở gốc site) và manifest daily. AdMob chấp nhận địa chỉ này làm website nhà phát triển.

Thiếu ID AdMob thì bản `prod` tự dùng quảng cáo test: chỉ dùng cho track thử nội bộ, không phát hành công khai.

## Nộp lên Google Play

1. Lần đầu: tạo app trên Play Console, rồi **tải AAB đầu tiên lên tay** (Play API không tạo được bản đầu). Icon 512 cho trang Store: `assets/store/play-icon-512.png`.
2. Play Console → API access → tạo service account, cấp quyền Release cho app, tải khoá JSON. Đưa khoá lên EAS: `npx eas-cli@latest credentials -p android` → Google Service Account. Không commit khoá.
3. Các lần sau: `npx eas-cli@latest submit -p android --latest` đẩy bản build mới nhất lên track `internal` ở dạng nháp (`eas.json` → `submit.production`). Vào Play Console để phát hành.

## Thay nội dung

- **Ảnh màn**: `assets/images/themes/<chủ đề>/1-5.webp`. Dùng WebP dọc 3:4 (khuyến nghị 1536×2048), mỗi file dưới 600 KB. Giữ nguyên tên file.
- **Bìa chủ đề**: `assets/images/ui/cover_<chủ đề>.webp`. **Ảnh daily dự phòng**: `assets/images/daily_fallback/1-14.webp`.
- **Nhạc / hiệu ứng**: `assets/audio/` (OGG). Chỉ dùng file CC0 hoặc tự tạo, và ghi nguồn vào `assets/audio/CREDITS.md`.
- **Thông số màn** (lưới, giờ, lượt xem…): sửa `tools/gen-levels.ts` rồi chạy `npm run gen:levels`.
- Sau mỗi lần thay, chạy `npm run check:assets && npm run check`.

## Trước khi phát hành

- [x] Package chính thức: `com.anhbanmai.naturepuzzle` (không đổi được sau khi lên Play).
- [ ] Thay ảnh thật. Kiểm tra 60 fps ở màn 50 trên máy thật (bản release).
- [ ] Đặt các ID thật (bảng trên) và host chính sách bảo mật.
- [ ] Play Console: Data safety (quảng cáo, Play Games), xếp hạng nội dung, đánh dấu "Có quảng cáo", `app-ads.txt`.
- [ ] Nội dung store listing: [`docs/store_listing.md`](docs/store_listing.md).
- [ ] Tài khoản developer cá nhân mới: chạy closed testing với đủ số tester và số ngày theo quy định hiện hành.

## Điện thoại thử tự cập nhật (D-023)

1. Actions → **Phone APK (kênh test)** → Run workflow, tải APK ở Artifacts, cài lên điện thoại.
2. Từ đó, mỗi lần đẩy code lên `main`, workflow **EAS Update (kênh test)** tự đăng bản cập nhật. Mở app, đóng hẳn rồi mở lại để thấy bản mới.
3. Đổi phần native (thư viện, quyền, icon…) thì tăng `version` trong `app.config.ts` rồi build lại APK.
