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

## D-011 · Vẽ mảnh bằng một atlas Skia

- Mọi mảnh được vẽ sẵn (clip theo path, bóng, viền) vào **một** texture, sau đó vẽ bằng `<Atlas>` + RSXform. Có 4 lớp: nổi trên bảng, đã khoá, khay, đang kéo. Mảnh không thuộc lớp nào thì có scale 0.
- Toàn bộ trạng thái mảnh là một object `PuzzleState` sửa tại chỗ trên UI thread (shared value). Mỗi khi `step()` báo có thay đổi thì tăng `tick`. Không có React state nào cho vị trí mảnh (SPEC §7.3).
- Atlas cũ được `dispose()` sau 1 giây khi rời màn (SPEC §11: giải phóng texture).
- Mảnh đã khoá được vẽ **trên** mảnh nổi. Thả một mảnh lên ô đã có mảnh khoá thì mảnh đó về khay.

## D-012 · Quy tắc React Compiler với Reanimated

- `experiments.reactCompiler` bật, nên lint cấm gán `sv.value = …` trong component. Đổi sang `sv.set(…)` (API của Reanimated 4).
- Gesture (Pan/Tap/Pinch) được dựng trong hàm `buildGesture` ở **ngoài** component, bọc `useMemo`. Callback của gesture chạy trên UI thread nên tách ra để compiler không hiểu nhầm là sửa state lúc render.
- Worklet helper phải khai báo **trước** worklet gọi nó, vì closure được bắt lúc khai báo.

## D-013 · Thử thách hàng ngày

- Ảnh daily lưu ở `documentDirectory/daily/` chứ không phải `Paths.cache`, vì hệ thống có thể xoá cache bất cứ lúc nào. Giữ tối đa 7 ảnh, ảnh ngày tương lai luôn được giữ.
- Ảnh đã có trong máy và khớp SHA-256 thì vẫn được gửi điểm dù đang mất mạng, vì đúng là ảnh chung của mọi người.
- Manifest tải về được kiểm tra từng mục: mục hỏng bị bỏ qua, không bỏ cả file. `imageUrl` bắt buộc là `https`.
- Màu nhấn và hiệu ứng thắng của daily lấy theo chủ đề `seed % 10`. Nhạc dùng bản menu.

## D-014 · Streak, thành tích, quảng cáo

- Streak tính theo **ngày hoàn thành** daily. Hết giờ không được tính là đã chơi. Màn hình chính chỉ hiện streak nếu hôm nay hoặc hôm qua có hoàn thành.
- 12 thành tích đều là loại _standard_: điều kiện cộng dồn (100/1000 mảnh, 10 màn xoay) do app tự đếm. Thành tích đạt khi offline được gửi lại ở lần đồng bộ sau.
- Hằng số interstitial nằm ở `progressLogic.ts`: cứ 3 lần thắng hiện 1 lần, cách nhau ≥ 120 giây, chỉ hiện sau khi đã thắng màn 6, không hiện ở daily.
- Thiếu ID AdMob thật thì bản prod cũng dùng TestIds. Thiếu App ID thì dùng app ID mẫu công khai của Google.

## D-015 · Âm thanh và hình ảnh tự sinh

- `tools/gen-audio.py` (numpy + ffmpeg) sinh 11 bản nhạc 32 giây và 10 hiệu ứng, giấy phép CC0. Mọi thành phần tuần hoàn theo độ dài vòng lặp nên lặp không có tiếng "tách". Tổng dung lượng khoảng 1,2 MB.
- `tools/gen-placeholders.py` sinh ảnh màn placeholder, `tools/gen-icons.py` sinh icon và splash. Không ghi đè file thật nếu không có `--force`.
- Thêm `metro.config.js` để Metro nhận `.ogg` làm asset. Jest ánh xạ `.ogg` sang file stub.

## D-016 · Play Games

- Module `modules/play-games` dùng DSL `ModuleDefinition` cổ điển (phần lớn module Expo SDK 58 vẫn dùng). `play-services-games-v2` mặc định bản `20.1.2`; đổi bằng gradle property `playGamesV2Version`. Lúc viết không truy cập được Maven của Google để xác nhận bản mới nhất.
- Saved Games dùng `RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED`, rồi JS gộp tiếp với bản trong máy bằng `mergeProgress` (giao hoán).
- Nếu không có `EXPO_PUBLIC_PGS_APP_ID` thì config plugin bỏ qua và JS dùng `NoopGamesService`.
- Giờ reset của bảng "theo ngày" chưa xác minh được (xem `docs/play_games_setup.md`).

## D-017 · CI và EAS

- `eas-build.yml` chỉ chạy tay để tiết kiệm lượt build EAS miễn phí. `preview-apk.yml` build bằng Gradle trên GitHub để kiểm tra phần native biên dịch được.
- `npm run check` gồm cả `prettier --check`, giống CI.

## D-018 · Không có slider

- SPEC §7.1 không có thư viện slider, nên âm lượng dùng nút −/+ theo bước 10%. Nút vẫn hỗ trợ `accessibilityActions` increment/decrement cho TalkBack.

## D-019 · Quy tắc R8 cho Room/WorkManager

- Expo SDK 58 bật `android.enableMinifyInReleaseBuilds=true`. Bản release đầu tiên văng ngay khi mở app: `Failed to create an instance of androidx.work.impl.WorkDatabase`. Tái hiện được trên emulator bằng workflow `emulator-smoke.yml`.
- Nguyên nhân: R8 xoá constructor không tham số của `WorkDatabase_Impl` (Room tạo lớp này bằng reflection). WorkManager do SDK quảng cáo của Google kéo vào.
- Cách sửa: thêm `extraProguardRules` trong `expo-build-properties` để giữ `<init>()` của mọi lớp con của `RoomDatabase`.

## D-020 · Package, studio và icon

- Chủ dự án chốt studio `anhbanmai`, package `com.anhbanmai.naturepuzzle` (đã kiểm tra chưa có trên Play). Không đổi được sau lần tải lên Play đầu tiên.
- Icon: mẫu "Bốn màu" (bốn mảnh ghép quanh bông hoa, nền `#7E57C2`). Không có nhân vật, để app không bị coi là nhắm tới trẻ em (SPEC §14 vẫn không đăng ký Families).
- Icon Play 512×512 (32-bit PNG) nằm ở `assets/store/play-icon-512.png`. Không bo góc, không đổ bóng: Play tự thêm.
- Đổi package nghĩa là app mới với Android: bản `com.example.*` cũ trên máy thử phải gỡ tay, và EAS tạo keystore mới cho package này.

## D-021 · Chỉ build ABI ARM

- Build `production` trên EAS (4 vCPU, 15,6 GB RAM) hai lần liền chết ở bước CMake (`Gradle build daemon disappeared unexpectedly`) khi biên dịch native cho cả 4 ABI.
- `expo-build-properties` → `buildArchs: ['armeabi-v7a', 'arm64-v8a']`. Điện thoại Android thật đều là ARM; bỏ x86/x86_64 (emulator, một số Chromebook) giảm nửa thời gian biên dịch native và dung lượng AAB.
- Workflow `emulator-smoke.yml` vẫn truyền `-PreactNativeArchitectures=x86_64` nên không bị ảnh hưởng.
- Bỏ x86 vẫn chưa đủ: daemon tiếp tục chết ở `minifyReleaseWithR8`, kể cả khi heap 4 GB, tức là cả máy hết RAM (R8 chạy cùng lúc nhiều tiến trình biên dịch C++). `app.config.ts` thêm plugin nhỏ (`withGradleProperties`): `org.gradle.workers.max=2`, `org.gradle.jvmargs=-Xmx3072m -XX:MaxMetaspaceSize=1024m`.
- Vẫn chết (lúc thì ở R8, lúc thì ở biên dịch Skia, có lần treo tới 45 phút). Chủ dự án chọn dùng EAS miễn phí ⇒ **tắt R8** (`enableMinifyInReleaseBuilds: false`, `enableShrinkResourcesInReleaseBuilds: false`). Đổi lại: code Java không được rút gọn, app nặng thêm vài MB. Quy tắc giữ lớp ở D-019 vẫn để nguyên, có hiệu lực lại khi bật R8 (khi chuyển sang máy build lớn).

## D-022 · Build AAB production trên GitHub Actions

- AAB trên EAS miễn phí vẫn hết RAM dù APK cùng cấu hình qua được, rồi hết lượt build tháng 12/2026. Chủ dự án chọn build trên GitHub Actions (máy 16 GB RAM, miễn phí cho repo công khai).
- Workflow `production-aab.yml` (chạy tay): `expo prebuild`, `gradlew bundleRelease`, ký bằng **chính keystore EAS** qua `-Pandroid.injected.signing.*` (không sửa `android/`). Keystore và mật khẩu chỉ nằm trong GitHub Secrets.
- Biến production (ID AdMob/PGS) kéo từ expo.dev bằng `eas env:pull` nếu có secret `EXPO_TOKEN`, để chỉ có một nơi lưu ID.
- versionCode do workflow đặt (mặc định `100 + số lần chạy`), không dùng bộ đếm remote của EAS. Nếu sau này lại build trên EAS, đặt bộ đếm EAS cao hơn bản đã lên Play (`eas build:version:set`).

## D-023 · Tự cập nhật qua EAS Update cho điện thoại thử

- Chủ dự án muốn cài một bản lên điện thoại và để app tự cập nhật mỗi khi đẩy code lên GitHub (21/12/2026). Thêm `expo-updates` (chủ dự án đồng ý thêm thư viện ngoài SPEC §7.1).
- `runtimeVersion: { policy: 'appVersion' }`: bản cập nhật chỉ tới build cùng `version`. Đổi phần native (thư viện mới, quyền, icon, package, plugin) thì **tăng `version`** trong `app.config.ts` và build lại APK/AAB, nếu không bản cập nhật JS mới có thể làm app văng.
- Kênh: build lấy kênh từ `EXPO_UPDATES_CHANNEL` (mặc định `production`); build trên EAS lấy từ `eas.json` (`production`, `preview`).
- `phone-apk.yml` (chạy tay): APK prod flavor, kênh `test`, ký bằng keystore EAS, versionCode mặc định `50 + số lần chạy` (nhỏ hơn AAB để Play cập nhật đè được).
- `eas-update-test.yml`: mỗi lần push lên `main` (trừ docs) chạy `eas update --branch test` với biến môi trường production. Kênh `production` (người dùng Play) không nhận bản này; khi muốn đẩy OTA cho Play thì đăng lên branch `production` có chủ đích.

## D-024 · Ảnh Pexels, bản đồ hành trình và túi hành trang

- Chủ dự án duyệt mockup ngày 21/12/2026: thay ảnh tạm (có in số màn) bằng 50 ảnh Pexels khác nhau cho 50 màn, 14 ảnh Pexels cho thử thách hằng ngày dự phòng, ảnh bìa chủ đề cắt từ ảnh màn. Ảnh Pexels dùng thương mại miễn phí, không bắt buộc ghi công; vẫn ghi trong phần Ghi công.
- Ảnh tải qua workflow trên nhánh `assets/pexels-preview` (`tools/fetch-pexels.py`, danh sách id trong `preview/pexels/chosen.json`), cắt 3:4, 1536×2048 webp, nén dưới 600 KB (SPEC §12).
- Màn danh sách của chủ đề thành **bản đồ hành trình**: 5 điểm dừng nối bằng đường chấm, thẻ lời dẫn cho điểm tiếp theo. Chỉ dùng View (không thêm thư viện native) để bản cập nhật OTA chạy được trên APK đã cài.
- `assets/config/story.json`: tên chương mỗi chủ đề, vật phẩm và lời dẫn mỗi màn (vi/en). Vật phẩm = màn đã thắng, không lưu thêm gì vào tiến độ.
- Màn **Túi hành trang** (`/bag`): 10 chương × 5 vật phẩm, vật phẩm hiện như con tem tròn cắt từ ảnh màn. Mở từ trang chính, bản đồ và hộp thoại thắng.
- Banner quảng cáo dùng cỡ cố định 320×50 (`BannerAdSize.BANNER`), nhỏ nhất AdMob cho phép.

## D-025 · Ảnh mẫu góc phải, gợi ý 2 lần, nhạc có giai điệu, nền chương

- Chủ dự án thấy ảnh mờ dưới bảng làm game quá dễ (21/12/2026): bỏ ảnh mờ ở mọi màn (`ghostOpacity` 0) và hiện ảnh mẫu nhỏ ở góc phải hàng trên bảng, cỡ bằng một mảnh (44 đến 112 px).
- Nút xem ảnh mẫu: 2 lượt miễn phí ở mọi màn (`previewLimit` 2, thử thách ngày vẫn 2). Hết lượt thì xem quảng cáo thưởng để được thêm 1 lượt; quảng cáo chưa tải xong thì báo để thử lại.
- Nhạc nền cũ chỉ là âm nền ambient 32 giây nên gần như không nghe ra nhạc. Thay bằng `tools/gen-music.py`: mỗi chủ đề một bài có vòng hợp âm, rải hợp âm, giai điệu ngũ cung, bass và lớp âm thanh thiên nhiên mỏng, 40 đến 64 giây, stereo 32 kHz, lặp liền mạch, vẫn CC0.
- Bản đồ hành trình lấy ảnh bìa của chủ đề làm nền (làm mờ) phủ màu nhấn của chủ đề, nền màn hình pha từ màu nhấn, để mỗi chương có màu riêng.

## D-026 · Thanh báo tiến trình cập nhật OTA

- Chủ dự án cần thấy app đã nhận bản cập nhật hay chưa (21/12/2026). `UpdateBanner` (dùng `useUpdates()` của expo-updates, chỉ JS nên đi được qua OTA) hiện ở đầu màn hình: đang kiểm tra, đang tải kèm phần trăm và thanh tiến trình, tải xong có nút Khởi động lại (`reloadAsync`), lỗi thì báo và cho đóng. Kiểm tra lần đầu 8 giây sau khi mở app (sau bước kiểm tra lúc khởi động), rồi mỗi lần quay lại app nếu đã cách ít nhất 1 phút. Báo "đang dùng bản mới nhất" một lần mỗi lần mở app.
- Cài đặt ghi bản đang chạy: thời điểm đăng bản cập nhật và kênh, hoặc "bản gốc trong file cài".

## D-027 · Nét mảnh ghép trên bảng, thả mảnh sai chỗ, rung rõ hơn

- Nét lưới trên bảng vẽ theo đúng cạnh mảnh ghép (tai lồi, rãnh lõm, `interiorEdgePaths`) thay cho ô vuông nét thẳng (21/12/2026).
- Thả mảnh sai chỗ ở bất kỳ đâu trên bảng, kể cả đè lên ô đã khoá, mảnh vẫn nằm lại (không về khay). Mảnh sai chỗ vẽ ở lớp trên, mảnh đã khoá ở lớp dưới; chạm vào chỗ có mảnh nổi thì nhặt mảnh nổi trên cùng. Đúng chỗ thì khoá như cũ. Bỏ quy tắc "không thả lên ô đã khoá" của SPEC §3.1.
- Rung trên Android dùng `Vibration` (motor) thay cho haptic feedback hệ thống, vốn bị tắt hoặc rất nhẹ trên nhiều máy: khớp mảnh 40 ms, thắng và thua có mẫu rung riêng.
- Nhạc nền: nếu `play()` bị bỏ qua vì file chưa nạp xong thì phát lại khi nạp xong.

## D-028 · Nhạc không phát khi máy để rung / im lặng

- Chủ dự án không nghe nhạc trên máy thật dù đã nhận bản cập nhật (21/12/2026). Nguyên nhân: `setAudioModeAsync({ playsInSilentMode: false })`. Trên Android, expo-audio 58 coi đó là "không phát khi chuông ở chế độ rung hoặc im lặng" (`AudioModule.kt`, `shouldPlayInSilentMode()`), nên nhạc và hiệu ứng bị chặn hết. Đổi thành `true`: game phát theo âm lượng media như các game khác.
- Nhạc nền đặt lại loop, âm lượng và lệnh phát khi file nạp xong; bộ canh 2 giây phát lại nếu nhạc lẽ ra phải chạy mà đang dừng.
- Bản thử (flavor dev hoặc kênh `test`) có mục "Kiểm tra âm thanh" trong Cài đặt: dòng tình trạng nhạc, nút phát thử nhạc, hiệu ứng và rung.

## D-029 · Nhạc nền theo chủ đề (bản chủ dự án duyệt)

- `tools/gen-music.py` viết lại: mỗi chủ đề có giọng, thang âm, nhịp, nhạc cụ giai điệu, kiểu đệm, bộ gõ và âm thanh thiên nhiên riêng. Bài 16 ô nhịp (3/4 thì 32) theo A → A' → B → A'', vọng và vang cộng vòng nên lặp liền mạch. Độ to chuẩn hoá RMS khoảng -15 dBFS (Thác nước -18), nhạc cụ qua bộ lọc thông thấp để bớt chói; âm thanh thiên nhiên cộng sau bộ lọc.
- Chủ dự án nghe thử trên trang riêng, góp ý 3 vòng (21/12/2026): làm lại Sông suối, Biển cả, Thác nước, Hang động (hạ quãng, bớt chói); giọt nước trong Hang động làm theo vật lý bọt khí (Phillips và cộng sự 2018; mô hình van den Doel: f0 = 3/r, cao độ tăng dần, tắt trong vài chục mili giây) kèm vang hang đá; Sông suối chọn bản 3 (sáo trúc + đàn tranh, ngũ cung, tiếng suối nhỏ).
- `python3 tools/gen-music.py --preview DIR` xuất thêm mp3 để nghe thử; `--variants DIR` xuất các bản thử trong `VARIANTS`. `seed_name` giữ đúng giai điệu của bản thử đã chọn.

## D-030 · Ảnh mẫu đúng tỉ lệ, khung bảng vừa khít ảnh

- Chủ dự án thấy ảnh mẫu góc phải bị cắt theo tỉ lệ một mảnh, không đúng ảnh thật (21/12/2026): ảnh mẫu giờ cao bằng một mảnh (44–112 px) và rộng theo đúng tỉ lệ ảnh (`thumbSize`), hiện trọn ảnh, không cắt.
- Khung bảng trước đây nới 4 px mỗi phía, bo góc 10 px, nền trắng lộ ra quanh ảnh làm viền các mảnh nổi lên: nền trắng giờ trùng đúng vùng ảnh, nét viền 2 px ôm sát mép ảnh từ bên ngoài.

## D-031 · Ảnh mẫu to hơn 30%, bảng ghép nhỏ lại

- Chủ dự án yêu cầu (21/12/2026): ảnh mẫu góc phải to hơn 30% (cao 1,3 mảnh, kẹp 57–146 px, vẫn đúng tỉ lệ ảnh) và phần ghép ảnh bên dưới nhỏ lại bớt: bảng giờ chiếm 88% chỗ trống (`BOARD_FILL`), mảnh trên bảng nhỏ đi khoảng 12%. Khay mảnh chờ giữ nguyên.

## D-032 · Khay mảnh chờ nhỏ lại, dễ xác nhận bản cập nhật

- Khay mảnh chờ thu nhỏ 12% (`TRAY_RATIO` 0,22 × 0,88), mảnh trong khay nhỏ theo. Giữ nguyên bảng ghép 88% (D-031) và ảnh mẫu to hơn 30% (D-031), vì chủ dự án báo chưa thấy thay đổi nhiều khả năng do máy chưa nạp bản cập nhật.
- Thanh báo "đang dùng bản mới nhất" ghi kèm thời điểm đăng của bản đang chạy để đối chiếu; quay lại app sau 15 giây (thay vì 1 phút) là kiểm tra lại.

## D-033 — Bảng ghép kín bề ngang, khay nhỏ, ảnh mẫu lên đầu màn (21/12/2026)

- Chủ dự án thấy bảng bị thu lại, trống hai bên. Bỏ mức 88% (D-031): bảng chiếm trọn chỗ trống, lề chỉ 4 px.
- Khay mảnh chờ còn 13% chiều cao màn (trước ~19%) để bảng ảnh 3:4 đủ cao mà vẫn kín bề ngang.
- Ảnh mẫu chuyển lên phần đầu màn, nằm bên phải hai hàng nút và bộ lọc, nên không còn đẩy bảng xuống. Cao cố định 150 px (tối đa 17% chiều cao màn), đúng tỉ lệ ảnh, không còn nhỏ đi ở màn nhiều mảnh.

## D-034 — Tên màn có dòng riêng ở đầu màn chơi (21/12/2026)

- Ảnh chụp từ máy chủ dự án cho thấy tên màn và tên chương bị cắt vì ảnh mẫu chiếm chỗ.
- Đầu màn chơi xếp thành 3 dòng bên trái ảnh mẫu: tên màn (tối đa 2 dòng) và chương; nút tạm dừng, đồng hồ, số mảnh đã ghép, nút xem mẫu; bộ lọc mảnh.

## D-035 — Cốt truyện "Cuốn sổ của ông" (22/12/2026)

- Chủ dự án duyệt bản cốt truyện trong Claude Doc "Cốt truyện Nature Puzzle: Cuốn sổ của ông", giữ cách xưng ông và cháu, không đặt tên nhân vật.
- Lời truyện nằm trong `assets/config/story.json` (prologue, letters, epilogue), đủ tiếng Việt và tiếng Anh.
- Mở đầu 3 trang hiện ở màn chính lần đầu (cờ `storyIntroSeen` trong Settings), có Bỏ qua.
- Màn chưa thắng lần nào: tạm dừng ngay khi vào lượt và hiện thẻ "Trang N · tên màn" với lời dẫn; bấm Bắt đầu ghép mới chạy đồng hồ. Lượt đang dở không hiện thẻ.
- Thắng màn: thêm dòng "Tấm ảnh thứ N đã lành lại". Khi lượt thắng làm đủ chương mà thư chưa đọc, lá thư hiện trước hộp thắng; chương cuối hiện trang cuối. Thư đã đọc lưu ở `lettersRead`.
- Túi hành trang có mục "Thư của ông": đọc lại phần mở đầu và các lá thư đã mở.

## D-036 — Ngôi nhà của ông thay bản đồ hành trình (22/12/2026)

- Chủ dự án duyệt mockup "Ngôi nhà của ông": tranh của ông treo trong nhà, mỗi chủ đề là một khu.
- Màn chọn chủ đề thành bản đồ ngôi nhà, xếp theo tầng: sân thượng (Cực quang: đài ngắm sao, Băng tuyết: gác mái), tầng 2 (Núi cao: phòng làm việc của ông, Sa mạc: phòng ngủ), tầng 1 (Rừng xanh: phòng khách, Sông suối: hành lang, Biển cả: phòng ăn, Thác nước: cầu thang), vườn (Mùa hoa: nhà kính, Hang động: tầng hầm). Thứ tự mở khoá giữ nguyên như cũ.
- Mỗi phòng: tường có 5 khung tranh (3 trên, 2 dưới) là 5 màn; khung đã ghép hiện ảnh, khung kế tiếp có nền sáng và chữ "Chạm để ghép", khung khoá có ổ khoá. Kệ bày kỷ vật đã nhận. Treo đủ 5 tranh thì phòng sáng đèn và nút "Đọc thư của ông" mở.
- Lời truyện đổi từ "ảnh trong sổ" sang "tranh treo trong nhà": mở đầu, trang cuối, thẻ "Tranh N" trước màn, dòng "Bức tranh thứ N đã treo lại lên tường" khi thắng.
- Tên phòng và các hàng của ngôi nhà nằm trong `assets/config/story.json` (`rooms`, `house`).

## D-037 — Ngôi nhà vẽ mặt cắt, kéo tranh treo lên tường (22/12/2026)

- Chủ dự án thấy ngôi nhà dạng danh sách và bản ảnh chụp thật chưa trực quan; duyệt mockup ngôi nhà vẽ mặt cắt (tham khảo Puzzle Villa: ghép hình xong trang trí từng phòng).
- Tranh nền `assets/images/ui/house.webp` (1200×1560, khoảng 50 KB) sinh từ `tools/gen-house-art.js` → `tools/house-art.svg`, đổi sang PNG bằng resvg-js rồi nén webp. Chỉ có phần tĩnh: trời đêm có cực quang, mái, 10 phòng có đồ đạc.
- App vẽ đè lên tranh nền bằng View (không thêm thư viện native, cập nhật OTA được): khung tranh và ảnh màn đã treo, lớp tối và ổ khoá cho phòng chưa mở, viền vàng nhấp nháy cho phòng đang chơi, ánh đèn cho phòng đủ tranh, nhãn tên phòng. Toạ độ ở `src/features/house/houseLayout.ts`.
- Chạm một phòng: ngôi nhà phóng to vào phòng đó (Animated transform). Bảng dưới có tranh vừa ghép chưa treo: kéo lên khung sáng trên tường, chạm khung sáng, hoặc bấm "Treo giúp tôi". Không có tranh chờ thì có nút "Ghép tranh tiếp" hoặc "Đọc thư của ông".
- Tranh đã treo lưu ở `settings.hung`. Chưa có danh sách (bản cũ) thì coi mọi màn đã thắng là đã treo. Phòng sáng đèn và mở thư khi đủ 5 tranh đã treo; thư không còn hiện ở hộp thắng.
- Hộp thắng có nút "Treo tranh lên tường" khi tranh chưa treo, đưa thẳng vào phòng của chương. `/themes` và `/themes/[themeId]` đều mở ngôi nhà (bản sau phóng to sẵn vào phòng).

## D-038 — Ngôi nhà 3D trong game (22/12/2026)

- Chủ dự án duyệt mockup "Mockup ngôi nhà 3D" (nhà gỗ mái rêu giữa rừng thu, cắt mặt trước như nhà búp bê, đủ 10 phòng) và chọn đưa vào game. Thay tranh nền vẽ mặt cắt của D-037 (đã bỏ `house.webp`, `houseLayout.ts`, `tools/gen-house-art.js`).
- Cảnh 3D là trang three.js r128 chạy offline trong `react-native-webview` (thư viện native mới, nên tăng `version` lên 0.2.0: bản cập nhật OTA chỉ tới APK mới, máy cài bản 0.1.0 phải cài lại APK). Chọn WebView thay expo-gl để giữ đúng cảnh đã duyệt (kết cấu vẽ bằng canvas, nhãn HTML).
- Mã cảnh ở `tools/house3d/scene.html`; `npm run gen:house3d` ghép three.min.js (devDependency `three@0.128.0`) và ảnh thu nhỏ 192×256 của 50 màn (JPEG base64) thành `src/features/house/house3d.generated.ts` (khoảng 1,2 MB). Chạy lại khi đổi cảnh hoặc ảnh màn.
- App gửi trạng thái vào cảnh (`window.__house.set`): tên phòng, khoá/mở, đèn, phòng đang chơi và từng khung (đã treo, chờ treo, màn kế, trống). Cảnh gửi lại `room` (phòng được chọn) và `frame` (khung được chạm).
- Thao tác: toàn cảnh chỉ kéo để xoay, không phóng to theo điểm chạm; chạm phòng thì phòng sáng viền rồi máy quay mới bay vào giữa phòng; trong phòng chụm hai ngón phóng to quanh giữa phòng. Chạm khung sáng (tranh vừa ghép) để treo, tranh bay lên tường; chạm tranh đã treo hoặc khung màn kế để chơi; nút "Treo giúp tôi" vẫn còn.
- Tranh treo cao trên tường, đồ đạc thấp, sàn tầng trên không che khi nhìn toàn cảnh. Màn toàn cảnh có nút "Vào <phòng đang chơi>" (cũng là đường cho kiểm thử Maestro và trình đọc màn hình).
- Cảnh chỉ vẽ lại khi có thay đổi (máy quay, viền chọn, tranh bay, khung nhấp nháy) để đỡ tốn pin.

## D-039 — Ngôi nhà nhìn thẳng mặt cắt (2.5D) (22/12/2026)

- Chủ dự án thấy bản 3D xoay tự do và bản nhìn chéo khó nhìn (tranh nhỏ, tối; sàn và vách của phòng này đè lên phòng kia), duyệt "Mockup ngôi nhà 2.5D" bản nhìn thẳng.
- Máy quay vuông góc (orthographic), nhìn thẳng từ trước, hơi chếch xuống (EL 0,1 rad), không xoay. Kéo để lướt trong giới hạn; chụm hai ngón chỉ phóng to trong phòng. Toàn cảnh thấy trọn thân nhà, kéo sang phải để xem nhà kính và đài ngắm sao.
- Các phòng xếp thành ô, có nẹp gỗ tối phía trước sàn và vách. Nhà nông lại (chiều sâu × 0,7), vách ngăn chỉ còn phần sau, tranh và đồ đạc hạ thấp để sàn tầng trên không che tranh.
- Tranh tự sáng (không chịu ánh sáng phòng) để giữ đúng màu ảnh, khung to hơn; phòng sáng hơn. Nhãn phòng nhỏ gọn, phòng khoá chỉ hiện ổ khoá.
- Chỉ đổi `tools/house3d/scene.html` và tệp sinh ra, nên tới máy bằng cập nhật OTA (runtime 0.2.0), không cần APK mới.
