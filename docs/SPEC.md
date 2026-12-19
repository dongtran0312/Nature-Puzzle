# SPEC — Game ghép hình thiên nhiên (Android, Expo)

> Tài liệu này là nguồn sự thật duy nhất cho agent build app. Điểm nào chưa ghi ở đây thì **hỏi lại**, không tự quyết.
> Phiên bản spec: 1.1 · 2026-12-18 · Stack: **Expo (React Native) + TypeScript**

---

## 0. Hướng dẫn cho agent (đọc trước tiên)

- Đọc hết file này trước khi viết dòng code đầu tiên. Lưu file vào repo tại `docs/SPEC.md` và tham chiếu nó trong `CLAUDE.md` / `AGENTS.md`.
- Làm tuần tự 7 giai đoạn ở mục 13. Hết mỗi giai đoạn thì **dừng lại**, báo cáo và gửi bản APK preview để chủ dự án chơi thử.
- Gặp chỗ mơ hồ hoặc mâu thuẫn thì hỏi. Quyết định kỹ thuật nhỏ nằm trong phạm vi thì tự chọn và ghi vào `docs/DECISIONS.md`.
- Không tự thêm tính năng ngoài phạm vi (hệ thống sao, gợi ý, mua hàng thật), dù thấy tiện.
- Cài package bằng `npx expo install <pkg>`, không dùng thẳng `npm add`, để phiên bản khớp với SDK.
- Đọc tài liệu Expo **đúng phiên bản SDK của project** (URL `docs.expo.dev/versions/vXX.0.0/...`), không đọc trang `latest`.
- Commit nhỏ, mỗi commit một việc. Không commit keystore, ID quảng cáo thật hay file bí mật.

---

## 1. Tổng quan & quyết định đã chốt

Đây là game ghép hình jigsaw cho Android, chạy offline là chính. Game có 50 màn chia thành 10 chủ đề thiên nhiên, mỗi chủ đề 5 màn. Thắng hết một chủ đề thì mở chủ đề sau. Độ khó tăng trong từng chủ đề và tiếp tục tăng qua các chủ đề.

| Hạng mục | Quyết định |
| --- | --- |
| Nền tảng | Android (bản đầu). Không làm gì chặn việc lên iOS sau này |
| Công nghệ | Expo SDK ổn định mới nhất, TypeScript, Expo Router. Màn chơi vẽ bằng React Native Skia + Reanimated + Gesture Handler |
| Kiểu build | Development build (`expo-dev-client`) + EAS Build. **Không dùng Expo Go được**, vì có AdMob và module native Play Games |
| Cơ chế | Jigsaw răng cưa: kéo thả mảnh tự do, thả gần đúng chỗ thì mảnh hít vào vị trí |
| Quy mô | 50 màn / 10 chủ đề × 5 màn |
| Mở khóa | Tuần tự. Thắng màn N thì mở màn N+1. Thắng màn 5 của chủ đề thì mở chủ đề tiếp theo |
| Yếu tố tăng khó | Số mảnh, giới hạn thời gian, mảnh bị xoay, giới hạn số lần xem ảnh mẫu |
| Nguồn ảnh | Ảnh AI do chủ dự án tự tạo, đóng gói sẵn trong app |
| Kiếm tiền | Có AdMob ngay từ bản đầu. Mua trong app làm sau, nhưng chừa sẵn interface |
| Tính năng kèm | Google Play Games (đăng nhập, lưu đám mây, bảng xếp hạng, thành tích), âm thanh + nhạc nền, thử thách hàng ngày |
| Không có trong bản đầu | Hệ thống 3 sao, nút gợi ý (hint) |

Tên tạm: **Nature Puzzle**. Package tạm: `com.example.naturepuzzle`. Phải đổi trước khi phát hành vì package không đổi được sau khi đã lên Play.

---

## 2. Phạm vi

**Trong phạm vi MVP**
- Màn chơi jigsaw có bảng (board) và khay mảnh (tray), xoay mảnh, đồng hồ, xem ảnh mẫu có giới hạn.
- 10 chủ đề × 5 màn, mở khóa tuần tự, độ khó lấy từ file cấu hình.
- Thắng / thua (hết giờ), chơi lại, tạm dừng, lưu lượt đang chơi khi thoát app.
- Thử thách hàng ngày: ảnh tải online, có kho ảnh dự phòng offline.
- Google Play Games: đăng nhập, Saved Games, 2 bảng xếp hạng, 12 thành tích.
- AdMob: banner, interstitial, rewarded, kèm form đồng ý (UMP).
- Hiệu ứng âm thanh, nhạc nền theo chủ đề, cài đặt âm lượng và rung.
- Giao diện tiếng Việt (mặc định) và tiếng Anh.

**Ngoài phạm vi (chỉ chừa interface)**
- Mua trong app: có `BillingService` stub và cờ `entitlements.removeAds` trong dữ liệu lưu.
- Hệ thống 3 sao, gợi ý: dữ liệu lưu đã có `bestTimeMs` và `previewsUsed` để làm sau.
- Tải thêm gói chủ đề qua mạng: `themes.json` đã có trường `source: "bundled" | "remote"`.

**Không làm**
- iOS, web, layout riêng cho tablet. Trên tablet chỉ cần chạy được, giao diện dọc tự co giãn.
- Ghép hình từ ảnh người chơi tự chọn, chơi nhiều người, chat.

---

## 3. Lối chơi cốt lõi

Người chơi kéo từng mảnh từ khay lên bảng. Mảnh thả gần đúng vị trí **và** đúng hướng thì hít vào chỗ và khóa lại. Đặt xong mảnh cuối là thắng.

### 3.1 Bố cục màn chơi (khóa dọc)
- **Thanh trên:** nút tạm dừng, tên màn ("Rừng xanh · 3/5"), đồng hồ, nút xem ảnh mẫu kèm số lượt còn lại.
- **Bảng:** chiếm khoảng 60% chiều cao màn hình, tỉ lệ ảnh 3:4, có viền và lưới mờ. Ảnh mờ (ghost) nằm dưới các mảnh, độ mờ theo cấu hình của màn.
- **Khay:** dải cuộn ngang ở dưới, cao khoảng 22% màn hình, chứa các mảnh chưa đặt, đã xáo trộn. Có 2 bộ lọc: "Tất cả" và "Mảnh viền".
- Người chơi được thả tạm mảnh lên chỗ trống của bảng (mảnh nổi, chưa khóa) để sắp xếp. Mảnh nổi không bao giờ che mảnh đã khóa.

### 3.2 Hình dạng mảnh
- Lưới gồm `cols × rows` mảnh. Mỗi cạnh trong có 1 tai (lồi) hoặc 1 lõm, chọn ngẫu nhiên theo `seed`. Cạnh viền ngoài phẳng.
- Tai vẽ bằng đường cong Bézier bậc 3, kích thước khoảng 20–25% cạnh mảnh, tâm lệch ngẫu nhiên ±8%.
- Cùng `seed` và cùng lưới thì bắt buộc ra đúng cùng một bộ hình mảnh. Điều này cần cho chơi lại và cho thử thách hàng ngày.
- Mỗi mảnh cắt từ ảnh gốc bằng `SkPath` clip, có viền sáng 1px và bóng đổ nhẹ. Khi load màn, render sẵn từng mảnh thành `SkImage` (offscreen surface / `makeImageSnapshot`). Không clip lại ở mỗi frame.

### 3.3 Tương tác
1. Chạm giữ một mảnh trong khay: mảnh phóng về kích thước thật và đi theo ngón tay. Khay tự cuộn khi kéo sát mép.
2. Thả mảnh: nếu tâm mảnh cách vị trí đúng ≤ 35% cạnh mảnh **và** góc xoay đúng, mảnh hít vào chỗ (animation 120ms, âm "tách", rung nhẹ). Mảnh đã khóa thì không kéo được nữa.
3. Thả sai chỗ nhưng vẫn trên bảng: mảnh thành mảnh nổi tại chỗ thả. Thả ra ngoài bảng: mảnh quay về khay.
4. Màn có xoay: mảnh xuất hiện ở góc 0°, 90°, 180° hoặc 270°. Chạm nhanh (tap) thì xoay +90° (animation 150ms). Thao tác kéo không làm mảnh xoay.
5. Xem ảnh mẫu: giữ nút thì lớp ảnh gốc phủ lên toàn bảng, thả tay thì đóng. Mỗi lần mở trừ 1 lượt. Hết lượt thì nút mờ đi, kèm lựa chọn xem quảng cáo để được thêm 1 lượt.
6. Đa chạm: mỗi lúc chỉ kéo được một mảnh. Màn có từ 48 mảnh trở lên thì cho pinch-zoom bảng từ 1× đến 2.5×, kéo bằng 2 ngón để di chuyển khung nhìn.

Mọi cử chỉ và animation chạy trên UI thread (worklet của Reanimated + Gesture Handler). Không cập nhật vị trí mảnh qua React state ở mỗi frame.

### 3.4 Đồng hồ, thắng, thua
- Màn không giới hạn giờ: đồng hồ đếm lên, chỉ dùng để ghi thời gian tốt nhất.
- Màn có giới hạn giờ: đồng hồ đếm ngược. Còn 10 giây thì số chuyển đỏ và có tiếng tích tắc.
- Hết giờ: hiện hộp thoại "Hết giờ" với 3 lựa chọn: xem quảng cáo để được +30 giây (tối đa 1 lần mỗi lượt chơi), chơi lại, hoặc về danh sách màn.
- Thắng: ảnh hoàn chỉnh sáng lên kèm hiệu ứng theo chủ đề (lá, nước, tuyết…) trong 1,5 giây. Sau đó hiện màn hình thắng gồm thời gian, thời gian tốt nhất và các nút "Màn tiếp", "Chơi lại", "Xem ảnh". "Xem ảnh" mở ảnh toàn màn hình, không có nút tải về.
- Tạm dừng: đồng hồ dừng, bảng bị che mờ để người chơi không nhìn trộm. App vào nền (`AppState`) thì tự tạm dừng.
- Lưu lượt đang chơi mỗi khi tạm dừng hoặc khi app vào nền: vị trí và góc từng mảnh, thời gian còn lại, số lượt xem mẫu đã dùng. Mở lại màn đó thì hỏi "Tiếp tục / Chơi lại".

---

## 4. Tiến trình: chủ đề, mở khóa, độ khó

Số mảnh tăng theo kiểu răng cưa. Trong một chủ đề, số mảnh tăng dần. Sang chủ đề mới, màn đầu bắt đầu thấp hơn một chút so với màn cuối chủ đề trước, rồi lại tăng. Toàn game đi từ 9 mảnh (màn 1) lên 96 mảnh (màn 50). Mọi con số nằm trong `assets/config/levels.json`, không viết cứng trong code.

### 4.1 Quy tắc mở khóa
- Màn 1 mở sẵn. Thắng màn N thì mở màn N+1.
- Màn đầu của chủ đề T+1 chỉ mở khi thắng màn 5 của chủ đề T. Thẻ chủ đề còn khóa hiện ổ khóa và dòng "Hoàn thành [chủ đề trước] để mở".
- Khi mở khóa chủ đề mới: thẻ chủ đề lật ra và nhạc của chủ đề mới vang lên.
- Màn đã thắng thì chơi lại thoải mái. Chơi lại chỉ cập nhật thời gian tốt nhất.
- Bản dev có cờ `EXPO_PUBLIC_DEBUG_UNLOCK_ALL` để mở hết màn khi test.

### 4.2 Bảng độ khó

| # | Chủ đề (id) | Màn | Lưới 5 màn (cột×hàng) | Số mảnh | Xoay mảnh | Giây/mảnh | Lượt xem mẫu | Ảnh mờ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Rừng xanh (`forest`) | 1–5 | 3×3, 3×4, 4×4, 4×5, 5×5 | 9→25 | Không | — | Không giới hạn | 35% |
| 2 | Sông suối (`river`) | 6–10 | 4×4, 4×5, 4×6, 5×6, 5×7 | 16→35 | Không | — | Không giới hạn | 25% |
| 3 | Núi non (`mountain`) | 11–15 | 4×5, 4×6, 5×6, 5×7, 6×7 | 20→42 | Không | 12 | Không giới hạn | 15% |
| 4 | Biển & bờ cát (`sea`) | 16–20 | 4×6, 5×6, 5×7, 6×7, 6×8 | 24→48 | Màn 4–5 | 11 | 3 | 0% |
| 5 | Thác nước (`waterfall`) | 21–25 | 5×6, 5×7, 6×7, 6×8, 6×9 | 30→54 | Màn 4–5 | 10 | 3 | 0% |
| 6 | Đồng hoa (`flowers`) | 26–30 | 5×7, 6×7, 6×8, 6×9, 7×9 | 35→63 | Màn 4–5 | 9 | 2 | 0% |
| 7 | Hoang mạc (`desert`) | 31–35 | 6×7, 6×8, 6×9, 7×9, 7×10 | 42→70 | Cả 5 màn | 8,5 | 2 | 0% |
| 8 | Băng tuyết (`snow`) | 36–40 | 6×8, 6×9, 7×9, 7×10, 8×10 | 48→80 | Cả 5 màn | 8 | 1 | 0% |
| 9 | Hang động (`cave`) | 41–45 | 6×9, 7×9, 7×10, 8×10, 8×11 | 54→88 | Cả 5 màn | 7,5 | 1 | 0% |
| 10 | Cực quang & trời đêm (`aurora`) | 46–50 | 7×9, 7×10, 8×10, 8×11, 8×12 | 63→96 | Cả 5 màn | 7 | 1 | 0% |

**Cách tính giới hạn giờ:** số mảnh × giây/mảnh, nhân 1,2 nếu màn có xoay, rồi làm tròn lên bội số của 10 giây. "—" nghĩa là không giới hạn giờ. Ví dụ màn 16: 24 mảnh × 11 = 264, làm tròn thành 270 giây. Màn 50: 96 × 7 × 1,2 = 806,4, làm tròn thành 810 giây.

Đây là số liệu cân bằng ban đầu. Sau khi chơi thử, nếu cần chỉnh thì chỉ sửa `levels.json` (sinh lại bằng script).

---

## 5. Thử thách hàng ngày

Mỗi ngày có một bức ảnh mới, giống nhau cho mọi người chơi: cùng lưới, cùng cách cắt mảnh. Bảng xếp hạng tính theo thời gian hoàn thành. Thử thách mở sau khi thắng màn 5 và không ảnh hưởng tiến trình 50 màn.

- **Ngày** tính theo UTC. Màn hình chính hiện đồng hồ đếm ngược tới đề tiếp theo, hiển thị theo giờ địa phương.
- **Thông số mặc định:** lưới 6×8 (48 mảnh), không xoay, giới hạn 8 phút, 2 lượt xem mẫu, không có ảnh mờ. Manifest có thể ghi đè thông số cho từng ngày.
- **Seed** = số nguyên lấy từ ngày dạng `YYYYMMDD`, dùng cho cả hình dạng mảnh lẫn thứ tự xáo trong khay.
- Chỉ **lượt hoàn thành đầu tiên trong ngày** được gửi lên bảng xếp hạng. Các lượt sau chơi cho vui.
- **Không có** rewarded +30 giây ở thử thách hàng ngày. Hết giờ thì ghi nhận là không hoàn thành.
- Lưu lịch sử từng ngày và chuỗi ngày chơi liên tiếp (streak) để tính thành tích.

### 5.1 Nguồn ảnh hàng ngày
- App tải `daily/manifest.json` từ một host tĩnh, ví dụ Cloudflare R2 hoặc Firebase Hosting. URL gốc lấy từ biến môi trường `EXPO_PUBLIC_DAILY_BASE_URL`. Không cần backend.
- Manifest liệt kê trước tối thiểu 60 ngày. Mỗi mục gồm `date`, `imageUrl`, `sha256`, `title {vi,en}` và thông số ghi đè (nếu có). App kiểm tra SHA-256 của ảnh bằng `expo-crypto`.
- Khi có mạng, app tải sẵn ảnh hôm nay và ngày mai vào cache (`expo-file-system`), giữ tối đa 7 ảnh.
- Không có mạng và không có cache: dùng kho 14 ảnh dự phòng đóng gói trong app, chọn ảnh theo `seed % 14`. Chế độ này hiện nhãn "Ngoại tuyến" và không gửi điểm.
- Ngày không có trong manifest (do quên cập nhật): cũng dùng kho dự phòng, nhưng vẫn gửi điểm vì mọi người chơi nhận cùng một ảnh.

---

## 6. Màn hình & luồng điều hướng

```
Splash ─► Màn hình chính ─┬─► Chọn chủ đề ─► Danh sách màn ─┐
                          ├─► Thử thách hôm nay ────────────┼─► MÀN CHƠI ◄──► Tạm dừng
                          └─► Cài đặt · BXH · Thành tích    │       │
                                                            │       ├─ xong mảnh cuối ─► Thắng ─(nếu là màn 5)─► Mở khóa chủ đề mới ─► Chọn chủ đề
                                                            │       └─ hết thời gian ──► Hết giờ (+30s QC · Chơi lại · Thoát)
```

Route của Expo Router (thư mục `src/app/`):

| Route | Màn hình |
| --- | --- |
| `index` | Màn hình chính: Chơi tiếp, Chọn chủ đề, Thử thách hôm nay, Cài đặt, BXH/Thành tích, banner QC |
| `themes/index` | Lưới 10 thẻ chủ đề, khóa hoặc mở |
| `themes/[themeId]` | Danh sách 5 màn của chủ đề, kèm thời gian tốt nhất |
| `play/[levelId]` | Màn chơi cho 50 màn |
| `daily` | Màn chơi thử thách hàng ngày (dùng chung component với `play`) |
| `settings` | Âm lượng nhạc, âm lượng hiệu ứng, rung, ngôn ngữ, Play Games, quyền riêng tư quảng cáo, chính sách bảo mật, credits |

- Màn chơi dùng chung cho cả 50 màn và daily, chỉ khác nguồn cấu hình và luật quảng cáo.
- Nút Back của Android: trong màn chơi thì mở Tạm dừng. Ở các màn khác thì lùi một bước. Ở màn hình chính thì hỏi có thoát app không.
- "Chơi tiếp" mở thẳng màn chưa thắng cao nhất, hoặc lượt đang chơi dở nếu có.
- Hết giờ → Thoát: về danh sách màn, hoặc về màn hình chính nếu đang chơi daily.

---

## 7. Kiến trúc kỹ thuật & thư viện

UI và điều hướng dùng React Native + Expo Router. Màn chơi là một `Canvas` của Skia, cử chỉ do Gesture Handler xử lý, animation chạy bằng Reanimated (shared values). Mọi dịch vụ bên ngoài (quảng cáo, Play Games, mua hàng, âm thanh, lưu trữ) nằm sau interface TypeScript. Nhờ vậy test có thể thay bằng bản giả, và bản dev vẫn chạy khi chưa có tài khoản Play hay AdMob.

### 7.1 Thư viện
Dùng bản ổn định mới nhất tương thích với SDK. Không thêm thư viện ngoài danh sách nếu chưa hỏi.

| Mục đích | Package |
| --- | --- |
| Khung app | `expo`, `expo-router`, `expo-dev-client`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui` |
| Vẽ màn chơi | `@shopify/react-native-skia` |
| Cử chỉ / animation | `react-native-gesture-handler`, `react-native-reanimated` |
| State | `zustand` |
| Lưu file JSON | `expo-file-system` |
| Âm thanh | `expo-audio` |
| Rung | `expo-haptics` |
| Hash ảnh daily | `expo-crypto` |
| Ảnh trong UI (ngoài màn chơi) | `expo-image` |
| Đa ngôn ngữ | `expo-localization` + `i18next` + `react-i18next` |
| Quảng cáo + UMP | `react-native-google-mobile-ads` (có config plugin, cần dev build) |
| Play Games Services v2 | **Module Expo tự viết** tại `modules/play-games` (Kotlin, Expo Modules API). Xem mục 9.2 |
| Mua trong app (để sau) | Chưa cài. Chỉ có `BillingService` stub |
| Test | `jest-expo`, `@testing-library/react-native`, Maestro (E2E) |
| Build / phát hành | EAS Build, EAS Submit (`eas.json`) |

### 7.2 Cấu trúc thư mục
```
src/
  app/                          # Expo Router routes (mục 6)
    _layout.tsx                 # providers: GestureHandlerRootView, i18n, stores, splash
  core/                         # theme, constants, i18n, seededRandom (mulberry32)
  data/
    models.ts                   # LevelConfig, ThemeConfig, Progress, SavedRun, DailyEntry
    levelRepository.ts
    progressRepository.ts       # đọc/ghi progress.json an toàn
    dailyRepository.ts          # manifest, cache, fallback
  services/
    ads/        AdsService.ts, AdMobAdsService.ts, NoopAdsService.ts
    games/      GamesService.ts, PlayGamesService.ts, NoopGamesService.ts
    billing/    BillingService.ts, StubBillingService.ts
    audio/      AudioService.ts
    storage/    jsonStore.ts    # ghi file .tmp rồi move, giữ bản .bak
  game/
    pieceGenerator.ts           # TS thuần: sinh hình mảnh từ seed (có test)
    snap.ts, shuffle.ts, timer.ts
    renderPieces.ts             # Skia: cắt ảnh thành SkImage cho từng mảnh
    PuzzleCanvas.tsx            # Canvas + gestures
    components/                 # Piece, Board, Tray, Ghost, PreviewOverlay, WinEffect
  features/                     # home, themes, levels, gameplay, daily, settings (UI + hooks)
modules/
  play-games/                   # Expo module Kotlin cho Play Games Services v2
assets/
  config/levels.json, themes.json
  images/themes/<themeId>/<1..5>.webp
  images/daily_fallback/<1..14>.webp
  images/ui/
  audio/music/<themeId>.ogg, audio/music/menu.ogg, audio/sfx/*.ogg
tools/
  gen-levels.ts                 # sinh levels.json từ bảng mục 4.2
  check-assets.ts               # kiểm tra kích thước/dung lượng ảnh, âm thanh
docs/  SPEC.md, DECISIONS.md, play_games_setup.md, daily_manifest.md
```

### 7.3 Nguyên tắc
- `pieceGenerator`, logic mở khóa, tính giờ và hàm gộp save viết bằng TypeScript thuần, không import React Native, và có unit test đầy đủ.
- RNG có seed dùng thuật toán tự viết (mulberry32) để kết quả giống nhau trên mọi máy. Không dùng `Math.random()` cho dữ liệu cần tái lập.
- Vị trí mảnh khi kéo nằm trong shared values của Reanimated. React state chỉ cập nhật khi có sự kiện: mảnh khóa, thắng, thua.
- Không gọi mạng trên đường chơi. Lỗi mạng không bao giờ làm crash app hay chặn việc chơi offline.
- Biến môi trường: `EXPO_PUBLIC_FLAVOR=dev|prod`, `EXPO_PUBLIC_DAILY_BASE_URL`, cùng các ID AdMob. Bản dev luôn dùng ID quảng cáo test của Google và tự chuyển sang `NoopGamesService` nếu chưa cấu hình Play Games.
- `app.config.ts`: `orientation: "portrait"`, `android.package`, đặt `minSdkVersion` / `targetSdkVersion` qua `expo-build-properties` theo yêu cầu hiện hành của Google Play (agent tự kiểm tra), và khai báo config plugin cho AdMob và Play Games.
- `eas.json` có 3 profile: `development` (dev client), `preview` (APK cài trực tiếp để chơi thử), `production` (AAB để nộp Play).

---

## 8. Dữ liệu, cấu hình & lưu trữ

Mọi file JSON đều có `schemaVersion` để migrate sau này.

### 8.1 `assets/config/themes.json`
```json
{
  "schemaVersion": 1,
  "themes": [
    {
      "id": "forest",
      "order": 1,
      "name": { "vi": "Rừng xanh", "en": "Forest" },
      "cover": "images/ui/cover_forest.webp",
      "music": "audio/music/forest.ogg",
      "winEffect": "leaves",
      "accentColor": "#2E7D32",
      "source": "bundled"
    }
  ]
}
```

### 8.2 `assets/config/levels.json`
```json
{
  "schemaVersion": 1,
  "levels": [
    {
      "id": 16,
      "themeId": "sea",
      "indexInTheme": 1,
      "image": "images/themes/sea/1.webp",
      "title": { "vi": "Bình minh trên biển", "en": "Sunrise over the sea" },
      "cols": 4, "rows": 6,
      "seed": 16016,
      "rotation": false,
      "timeLimitSec": 270,
      "previewLimit": 3,
      "ghostOpacity": 0.0
    }
  ]
}
```
- Quy ước: `previewLimit: -1` là không giới hạn lượt xem mẫu, `timeLimitSec: 0` là không giới hạn giờ.
- Vì Metro không `require` được đường dẫn động, ảnh được tra qua một map tĩnh sinh tự động: `src/data/imageRegistry.ts`, do `tools/gen-levels.ts` tạo ra.
- `tools/gen-levels.ts` sinh `levels.json` từ bảng ở mục 4.2. Kèm test kiểm tra: đủ 50 màn, id liên tục, file ảnh tồn tại.

### 8.3 Tiến trình: `progress.json` (`FileSystem.documentDirectory`)
```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-18T09:00:00Z",
  "levels": { "1": { "completed": true, "bestTimeMs": 41230, "plays": 3, "firstCompletedAt": "..." } },
  "daily": { "2026-12-18": { "completed": true, "timeMs": 302100, "submitted": true } },
  "dailyStreak": { "current": 4, "best": 9, "lastDate": "2026-12-18" },
  "stats": { "piecesPlaced": 1840, "totalPlayMs": 5400000, "previewsUsed": 37, "rotatedLevelsWon": 3 },
  "entitlements": { "removeAds": false },
  "adState": { "winsSinceInterstitial": 2, "lastInterstitialAt": "..." }
}
```
- Lượt đang chơi dở lưu riêng ở `saved_run.json`, mỗi lúc chỉ có một. Nội dung: levelId hoặc ngày daily, vị trí và góc từng mảnh, các mảnh đã khóa, thời gian, số lượt xem mẫu đã dùng. File này không đồng bộ đám mây.
- Cài đặt (âm lượng nhạc, âm lượng hiệu ứng, rung, ngôn ngữ) lưu ở `settings.json`, cũng không đồng bộ.
- Ghi an toàn: ghi ra file `.tmp` rồi move đè lên file chính, và giữ bản `.bak`. Nếu file hỏng khi đọc thì khôi phục từ `.bak`. **Không bao giờ** được xóa trắng tiến trình.

### 8.4 Đồng bộ đám mây (Saved Games)
- Dùng một snapshot tên `progress`, nội dung là `progress.json`.
- Đồng bộ khi mở app (sau khi đăng nhập), sau mỗi lần thắng màn, và khi app vào nền. Tối đa 1 lần mỗi 60 giây.
- **Gộp, không ghi đè:**
  - Màn đã hoàn thành: lấy hợp của hai bên.
  - `bestTimeMs`: lấy giá trị nhỏ hơn.
  - `plays` và `stats`: lấy giá trị lớn hơn.
  - `daily`: gộp theo từng ngày.
  - `removeAds`: OR.

  Hàm gộp phải có tính giao hoán và có unit test.

---

## 9. Âm thanh, Google Play Games, quảng cáo

Cả ba đều không được chặn việc chơi: dịch vụ nào lỗi hoặc bị tắt thì game vẫn chạy bình thường.

### 9.1 Âm thanh (`expo-audio`)
- **Nhạc nền:** 10 bản theo chủ đề và 1 bản cho menu. Phong cách ambient kèm tiếng thiên nhiên. Định dạng OGG, lặp liền mạch, mỗi file dưới 1,5 MB. Chuyển bài fade 800ms.
- **Hiệu ứng:** nhấc mảnh, mảnh hít vào chỗ, thả sai, xoay, mở ảnh mẫu, tích tắc 10 giây cuối, thắng, thua, mở khóa chủ đề, bấm nút.
- **Nguồn:** chỉ dùng file giấy phép CC0 hoặc tự tạo. Ghi rõ nguồn và giấy phép trong `assets/audio/CREDITS.md`.
- **Cài đặt:** 2 thanh âm lượng riêng (nhạc, hiệu ứng) và công tắc rung. App vào nền thì tắt nhạc.

### 9.2 Google Play Games Services v2 — module `modules/play-games`
- Không có package Expo chính thức, nên agent tự viết module bằng Expo Modules API (Kotlin), bọc thư viện `com.google.android.gms:play-services-games-v2`. Module có config plugin để ghi `games-ids.xml` và metadata `APP_ID` vào AndroidManifest.
- API module cần có: `isAuthenticated()`, `signIn()`, `submitScore(leaderboardId, score)`, `showLeaderboard(id)`, `unlockAchievement(id)`, `incrementAchievement(id, steps)`, `showAchievements()`, `loadSnapshot(name)`, `saveSnapshot(name, json)`.
- **Đăng nhập** tự động khi mở app. Không đăng nhập được thì vẫn chơi bình thường; nút BXH/Thành tích đổi thành "Đăng nhập Play Games".
- **Bảng xếp hạng (2):**
  1. "Thử thách hàng ngày": thời gian nhanh nhất, số nhỏ xếp trên, xem theo ngày.
  2. "Chuỗi ngày dài nhất": số lớn xếp trên.

  Agent kiểm tra trong tài liệu Play Games giờ reset của bảng "theo ngày", và ghi chú lại nếu lệch với ngày UTC của game.
- **Thành tích (12):**

| Thành tích | Điều kiện |
| --- | --- |
| Bước đầu | Thắng màn 1 |
| Người gác rừng | Hoàn thành chủ đề Rừng xanh |
| Nhà thám hiểm | Hoàn thành 5 chủ đề |
| Chứng nhân cực quang | Hoàn thành cả 50 màn |
| Tay nhanh | Thắng một màn có giới hạn giờ khi còn ≥ 50% thời gian |
| Mắt tinh | Thắng một màn từ chủ đề 4 trở đi mà không xem ảnh mẫu |
| Bậc thầy xoay | Thắng 10 màn có xoay mảnh |
| Trăm mảnh | Đặt đúng 100 mảnh (cộng dồn) |
| Nghìn mảnh | Đặt đúng 1.000 mảnh (cộng dồn) |
| Ngày mới | Hoàn thành thử thách hàng ngày đầu tiên |
| Chuỗi 7 ngày | Chơi daily 7 ngày liên tiếp |
| Chuỗi 30 ngày | Chơi daily 30 ngày liên tiếp |

- Agent viết `docs/play_games_setup.md` hướng dẫn tạo BXH và thành tích trên Play Console, rồi dán các ID vào app config.

### 9.3 Quảng cáo (`react-native-google-mobile-ads`)
- **Đồng ý (UMP):** hiện form trước khi khởi tạo quảng cáo. Trong Cài đặt có mục "Quyền riêng tư quảng cáo" để mở lại form.
- **Banner:** chỉ ở màn hình chính, danh sách chủ đề và danh sách màn. Không bao giờ hiện trong màn chơi.
- **Interstitial:**
  - Hiện sau màn hình thắng, khi người chơi bấm "Màn tiếp".
  - Cứ 3 lần thắng hiện 1 lần, hai lần cách nhau tối thiểu 120 giây.
  - Không hiện trước khi người chơi thắng màn 6, không hiện sau daily, không hiện lúc mở app.
- **Rewarded (người chơi tự chọn):**
  - +30 giây khi hết giờ: 1 lần mỗi lượt chơi, không áp dụng cho daily.
  - +1 lượt xem ảnh mẫu khi đã hết lượt.

  Chỉ cộng thưởng khi nhận được callback xác nhận phần thưởng.
- Không có mạng hoặc quảng cáo chưa tải xong: ẩn nút rewarded và bỏ qua interstitial. Không bao giờ bắt người chơi chờ quảng cáo.
- ID quảng cáo lấy từ biến môi trường. Bản dev luôn dùng ID test (`TestIds`).
- Nếu `entitlements.removeAds = true` thì tắt banner và interstitial, vẫn giữ rewarded. `StubBillingService` luôn trả `false`.

---

## 10. Nội dung ảnh AI

Cần tạo 64 ảnh cho bản 1.0: 50 ảnh màn chơi và 14 ảnh dự phòng cho daily. Ngoài ra cần ít nhất 60 ảnh daily đặt trên host. Agent **không** tạo ảnh. Trong lúc chờ, agent dùng ảnh placeholder (gradient kèm số màn) đúng kích thước và đúng đường dẫn, để sau này chỉ việc chép đè ảnh thật.

- **Thông số file:** tỉ lệ 3:4 dọc, xuất gốc 1536×2048 px, nén sang WebP chất lượng 85, mỗi file dưới 600 KB. Đặt tại `assets/images/themes/<themeId>/<1..5>.webp`. `tools/check-assets.ts` báo lỗi nếu ảnh không đạt.
- **Quy tắc ảnh:**
  - Ảnh nhiều chi tiết. Tránh mảng lớn một màu (trời trơn, nước phẳng, tuyết trắng) chiếm quá 25% khung hình.
  - Không có chữ, logo, watermark, người nhận diện được, hay nhân vật có bản quyền.
  - Cả game dùng một phong cách duy nhất.
- **Bản quyền:** kiểm tra điều khoản của công cụ AI có cho phép dùng thương mại không. Lưu prompt của từng ảnh vào `assets/images/PROMPTS.md`.

**Mẫu prompt**
```
[CHỦ THỂ], [CHI TIẾT TIỀN CẢNH], [THỜI ĐIỂM/ÁNH SÁNG],
portrait 3:4, rich details across the whole frame, vibrant natural colors,
[soft watercolor illustration | realistic landscape photography],
no text, no people, no watermark
```

**Chủ thể gợi ý**

| Chủ đề | Màn 1 | Màn 2 | Màn 3 | Màn 4 | Màn 5 |
| --- | --- | --- | --- | --- | --- |
| Rừng xanh | Lối mòn rừng phong đỏ | Nai dưới tán thông | Nấm và rêu bên gốc cây | Rừng tre trong sương | Rừng nhiệt đới có vẹt |
| Sông suối | Con suối đá cuội | Cầu gỗ qua sông | Sông uốn khúc nhìn từ trên | Thuyền trên sông lúc hoàng hôn | Bến sông mùa thu |
| Núi non | Đồi chè bậc thang | Đỉnh núi tuyết và hồ | Ruộng bậc thang mùa lúa chín | Đèo núi uốn lượn | Dãy núi đá vôi lúc bình minh |
| Biển & bờ cát | Bình minh trên biển | Bãi đá và hồ nước triều | Rạn san hô và cá | Làng chài với thuyền thúng | Vịnh đảo đá |
| Thác nước | Thác nhỏ giữa rừng | Thác nhiều tầng | Thác và cầu vồng | Thác trong hang đá | Thác lớn nhìn từ xa |
| Đồng hoa | Đồng hoa hướng dương | Hoa oải hương | Vườn tulip nhiều màu | Hoa dại và bướm | Đồi hoa tam giác mạch |
| Hoang mạc | Đồi cát và đoàn lạc đà | Ốc đảo xanh | Xương rồng nở hoa | Vách đá đỏ | Sa mạc dưới trời sao |
| Băng tuyết | Rừng thông phủ tuyết | Ngôi nhà gỗ trong tuyết | Chim cánh cụt trên băng | Hang băng xanh | Làng núi mùa đông |
| Hang động | Nhũ đá và hồ ngầm | Cửa hang có tia nắng | Hang có rừng bên trong | Hang phát sáng (đom đóm) | Thạch nhũ nhiều màu |
| Cực quang & trời đêm | Cực quang trên hồ đóng băng | Dải Ngân Hà trên núi | Trăng tròn trên biển | Đèn lồng và đom đóm bên hồ | Cực quang và lều trại |

---

## 11. Yêu cầu phi chức năng

| Hạng mục | Yêu cầu |
| --- | --- |
| Hiệu năng | Ổn định 60 fps khi kéo mảnh ở màn 96 mảnh, trên máy tầm trung RAM 4 GB, bản release |
| Load màn | Dưới 1,5 giây với 96 mảnh, có màn chờ ngắn. Render mảnh xong trước khi cho tương tác |
| Bộ nhớ | Dưới 300 MB khi đang chơi. Giải phóng `SkImage` của màn cũ khi thoát |
| Khởi động | Mở lạnh tới màn hình chính dưới 2,5 giây. Play Games và AdMob khởi tạo sau khi màn hình chính đã hiện |
| Dung lượng | File AAB dưới 80 MB. Nếu vượt thì báo lại để cân nhắc phương án khác |
| Offline | Toàn bộ 50 màn chơi được ở chế độ máy bay |
| Độ bền dữ liệu | Không mất tiến trình khi app bị kill giữa lúc ghi, khi đổi máy (qua Saved Games), khi cập nhật phiên bản |
| Màn hình | Khóa dọc. Co giãn từ 5" đến tablet 10". Tôn trọng tai thỏ và thanh điều hướng cử chỉ (`react-native-safe-area-context`) |
| Trợ năng | Vùng chạm tối thiểu 48 dp. Chữ theo cỡ chữ hệ thống tới 130% mà không vỡ giao diện. `accessibilityLabel` cho các nút menu |
| Ngôn ngữ | Tiếng Việt mặc định, tiếng Anh theo ngôn ngữ máy. Không có chuỗi hiển thị nào viết cứng trong code |
| Quyền riêng tư | App không tự thu thập dữ liệu cá nhân, chỉ có SDK của Google (AdMob, Play Games). Có URL chính sách bảo mật, liên kết từ Cài đặt |
| Chất lượng code | TypeScript `strict`. `npx expo lint` và `tsc --noEmit` không có lỗi. Format bằng Prettier |

---

## 12. Kiểm thử & tiêu chí nghiệm thu

Chỉ báo một giai đoạn là xong khi mọi test đã qua và đạt tiêu chí của giai đoạn đó.

**Test tự động bắt buộc**
- **Unit (Jest):**
  - Sinh mảnh tái lập được: cùng seed thì ra cùng kết quả, tai/lõm của hai mảnh kề nhau khớp nhau, viền ngoài phẳng.
  - Điều kiện snap: kiểm tra cả khoảng cách lẫn góc.
  - Logic mở khóa và cách tính giới hạn giờ.
  - Hàm gộp Saved Games: giao hoán, không mất dữ liệu.
  - Tính streak qua các ngày UTC, chọn ảnh daily dự phòng, quy tắc tần suất interstitial.
- **Cấu hình:** đủ 50 màn và 10 chủ đề, mọi đường dẫn ảnh và âm thanh tồn tại, số mảnh khớp bảng 4.2.
- **Component (RNTL):** thẻ chủ đề hiện đúng trạng thái khóa/mở, hộp thoại hết giờ, màn hình thắng.
- **E2E (Maestro, chạy trên emulator):** mở app → vào màn 1 → bấm nút debug "Tự giải" để đặt từng mảnh → màn hình thắng hiện ra → màn 2 đã mở. Có thêm một flow kéo thả thật cho ít nhất 1 mảnh.

**Kiểm thử thủ công**
- [ ] Chơi hết chủ đề 1 trên máy thật: kéo thả mượt, mảnh hít vào chỗ tự nhiên
- [ ] Màn 50 (96 mảnh): kéo không giật, zoom và pan hoạt động
- [ ] Thoát app giữa màn rồi mở lại: tiếp tục đúng chỗ
- [ ] Bật chế độ máy bay: màn thường chơi được, daily dùng ảnh dự phòng và hiện nhãn "Ngoại tuyến"
- [ ] Cài trên máy thứ hai cùng tài khoản Google: tiến trình được khôi phục
- [ ] Quảng cáo test hiện đúng chỗ và không bao giờ che màn chơi
- [ ] Chuyển ngôn ngữ máy sang tiếng Anh: không còn chuỗi tiếng Việt nào

**Nghiệm thu bản 1.0**
1. Chơi được 50 màn từ đầu đến cuối, mở khóa đúng quy tắc, thông số đúng `levels.json`.
2. Daily đổi đề theo ngày UTC và gửi điểm lên bảng xếp hạng.
3. Play Games hoạt động với tài khoản test: đăng nhập, lưu đám mây, 2 BXH, 12 thành tích.
4. AdMob chạy bằng ID test, đúng quy tắc tần suất, có form đồng ý.
5. Đạt các chỉ tiêu ở mục 11.
6. `eas build -p android --profile production` ra được AAB, có hướng dẫn trong `README.md`.

---

## 13. Kế hoạch build theo giai đoạn

Hết mỗi giai đoạn: dừng lại, báo cáo (đã làm gì, test nào đã qua, còn vướng gì, cần chủ dự án cung cấp gì), và gửi APK từ profile `preview`.

1. **Nền móng:**
   - Tạo project bằng `npx create-expo-app@latest` (TypeScript, Expo Router).
   - Cài `expo-dev-client`, viết `eas.json` 3 profile, cấu hình lint, `tsc` strict, i18n VI/EN, theme.
   - Viết interface cho các service, kèm bản Noop.

   *Nghiệm thu:* dev build chạy tới màn hình chính trống; CI chạy lint, typecheck và jest đều qua.
2. **Prototype màn chơi (rủi ro lớn nhất):**
   - Viết `pieceGenerator`, `renderPieces`, board, tray, kéo thả, snap và điều kiện thắng.
   - Dùng 1 ảnh placeholder với 3 cỡ lưới: 3×3, 6×8, 8×12.

   *Nghiệm thu:* 60 fps ở 96 mảnh trên máy thật (bản release), unit test sinh mảnh đều qua. **Dừng lại chờ chủ dự án duyệt cảm giác chơi.**
3. **Đủ cơ chế độ khó:** xoay mảnh, đồng hồ, thua khi hết giờ, ảnh mờ, xem mẫu có giới hạn, tạm dừng, lưu lượt dở, zoom/pan.
4. **Nội dung & tiến trình:**
   - `themes.json`, `levels.json` sinh bằng script, `imageRegistry`, 50 ảnh placeholder.
   - Màn hình chủ đề, danh sách màn, mở khóa, `progress.json`, cài đặt.

   *Nghiệm thu:* chơi thông 50 màn bằng nút "Tự giải".
5. **Âm thanh & hoàn thiện giao diện:** nhạc theo chủ đề, hiệu ứng âm thanh, rung, hiệu ứng thắng theo chủ đề, hoạt cảnh mở khóa, icon app, splash.
6. **Online:**
   - Daily: manifest, cache, ảnh dự phòng.
   - Module `play-games`: đăng nhập, snapshot kèm hàm gộp, BXH, thành tích.
   - AdMob + UMP với ID test.
   - Viết `docs/play_games_setup.md` và `docs/daily_manifest.md`.
7. **Phát hành:**
   - Thay ảnh thật, kiểm tra các chỉ tiêu phi chức năng.
   - `eas build --profile production` ra AAB.
   - `README.md` hướng dẫn build và cách đặt ID thật.
   - Bản nháp nội dung store listing VI/EN, trang chính sách bảo mật.

---

## 14. Giả định cần xác nhận & lưu ý phát hành

Các mục dưới đây đang dùng giá trị mặc định. Nếu chủ dự án không sửa, agent làm theo mặc định.

- [ ] **Đối tượng người chơi:** mặc định là mọi lứa tuổi nhưng **không** đăng ký chương trình dành cho trẻ em (Families). Nếu nhắm tới trẻ em thì quy tắc quảng cáo và Play Games khác hẳn, phải sửa spec trước giai đoạn 6.
- [x] **Tên app và package:** Nature Puzzle / `com.anhbanmai.naturepuzzle` (studio anhbanmai, chốt 2026-12-19).
- [ ] **Phong cách ảnh:** tranh màu nước hay ảnh chân thực. Chọn một và giữ cho cả 50 màn.
- [ ] **Host manifest daily:** Cloudflare R2 hay Firebase Hosting, và ai cập nhật ảnh mỗi 2 tháng.
- [ ] **Cân bằng độ khó:** chỉnh lại sau khi chơi thử giai đoạn 4.
- [ ] **Thời điểm mở daily:** sau màn 5 (mặc định) hay mở ngay từ đầu.

**Lưu ý khi lên Google Play** (kiểm tra lại quy định hiện hành trước khi nộp):
- Tài khoản developer cá nhân mới thường phải chạy closed testing với một số tester tối thiểu, trong một số ngày liên tục, rồi mới được lên production. Nên chuẩn bị danh sách tester từ giai đoạn 5.
- Cần khai báo Data safety (AdMob và Play Games có thu thập mã quảng cáo và dữ liệu chẩn đoán), xếp hạng nội dung, và đánh dấu "App có quảng cáo".
- App AdMob phải liên kết với app trên Play và có file `app-ads.txt` trên website của bạn.
