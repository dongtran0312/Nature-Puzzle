# Cài đặt Google Play Games Services v2

App chạy bình thường khi chưa cấu hình: thiếu `EXPO_PUBLIC_PGS_APP_ID` thì dùng `NoopGamesService`,
không hiện nút Bảng xếp hạng / Thành tích.

## 1. Tạo project Play Games trên Play Console

1. Play Console → app Nature Puzzle → **Grow users → Play Games Services → Setup and management → Configuration**.
2. Chọn _No, my game doesn't use Google APIs_ → tạo project mới.
3. **Credentials → Add credential → Android**:
   - Package name: giống `ANDROID_PACKAGE` trong `app.config.ts` (đổi khỏi `com.example.…` trước).
   - SHA-1: lấy từ `npx eas-cli credentials -p android` (keystore EAS) **và** SHA-1 "App signing key"
     trong Play Console → Setup → App integrity (bản tải từ Play dùng khoá này).
4. Ghi lại **Project ID** (chuỗi số, ví dụ `123456789012`) → `EXPO_PUBLIC_PGS_APP_ID`.
5. **Testers**: thêm tài khoản Gmail dùng để thử khi game chưa publish.

## 2. Bảng xếp hạng (2)

| Tên                 | Định dạng điểm              | Thứ tự            | Biến môi trường             |
| ------------------- | --------------------------- | ----------------- | --------------------------- |
| Thử thách hàng ngày | **Time** (milliseconds)     | Smaller is better | `EXPO_PUBLIC_PGS_LB_DAILY`  |
| Chuỗi ngày dài nhất | Numeric, 0 chữ số thập phân | Larger is better  | `EXPO_PUBLIC_PGS_LB_STREAK` |

App gửi điểm daily = thời gian hoàn thành (ms), chỉ lượt hoàn thành đầu tiên của ngày.

> **Giờ reset bảng "Hôm nay" (daily view):** theo tài liệu Play Games mà tôi biết, các khung thời gian
> daily/weekly của leaderboard reset theo **giờ Thái Bình Dương (PT)**, không phải UTC. Ngày của game
> theo UTC nên lệch 7–8 tiếng: điểm đề ngày D (UTC) có thể nằm vắt qua hai "ngày" của bảng.
> Không kiểm tra lại được tài liệu lúc viết (không truy cập được trang Google) — chủ dự án nên
> xác nhận trên trang _Leaderboards_ của Play Games Services. Nếu cần khớp tuyệt đối, có thể
> tạo bảng theo đề (không làm trong bản này vì vượt phạm vi SPEC).

## 3. Thành tích (12) — loại _Standard_ (không incremental)

Điều kiện được tính trong app (`src/data/achievements.ts`), app chỉ gọi `unlock`.

| Thành tích           | Điều kiện                                         | Biến môi trường                       |
| -------------------- | ------------------------------------------------- | ------------------------------------- |
| Bước đầu             | Thắng màn 1                                       | `EXPO_PUBLIC_PGS_ACH_FIRST_STEP`      |
| Người gác rừng       | Hoàn thành chủ đề Rừng xanh                       | `EXPO_PUBLIC_PGS_ACH_FOREST_KEEPER`   |
| Nhà thám hiểm        | Hoàn thành 5 chủ đề                               | `EXPO_PUBLIC_PGS_ACH_EXPLORER`        |
| Chứng nhân cực quang | Hoàn thành cả 50 màn                              | `EXPO_PUBLIC_PGS_ACH_AURORA_WITNESS`  |
| Tay nhanh            | Thắng màn có giới hạn giờ khi còn ≥ 50% thời gian | `EXPO_PUBLIC_PGS_ACH_QUICK_HANDS`     |
| Mắt tinh             | Thắng màn từ chủ đề 4 trở đi không xem ảnh mẫu    | `EXPO_PUBLIC_PGS_ACH_SHARP_EYE`       |
| Bậc thầy xoay        | Thắng 10 màn có xoay mảnh                         | `EXPO_PUBLIC_PGS_ACH_ROTATION_MASTER` |
| Trăm mảnh            | Đặt đúng 100 mảnh (cộng dồn)                      | `EXPO_PUBLIC_PGS_ACH_HUNDRED_PIECES`  |
| Nghìn mảnh           | Đặt đúng 1.000 mảnh (cộng dồn)                    | `EXPO_PUBLIC_PGS_ACH_THOUSAND_PIECES` |
| Ngày mới             | Hoàn thành daily đầu tiên                         | `EXPO_PUBLIC_PGS_ACH_NEW_DAY`         |
| Chuỗi 7 ngày         | Chơi daily 7 ngày liên tiếp                       | `EXPO_PUBLIC_PGS_ACH_STREAK_7`        |
| Chuỗi 30 ngày        | Chơi daily 30 ngày liên tiếp                      | `EXPO_PUBLIC_PGS_ACH_STREAK_30`       |

Mỗi thành tích cần icon 512×512 PNG trên Play Console. Thành tích đạt khi chưa đăng nhập sẽ được gửi
lại ở lần đồng bộ sau.

## 4. Saved Games

Bật **Saved Games** trong Configuration. App dùng snapshot tên `progress`, gộp với tiến độ trên máy
(`mergeProgress`), đồng bộ khi mở app, sau mỗi lần thắng và khi vào nền (tối đa 1 lần / 60 giây).

## 5. Đưa ID vào bản build

Các ID **không phải bí mật**, nhưng giữ ngoài repo cho gọn:

- Local: chép `.env.example` → `.env.local`, điền giá trị.
- EAS: expo.dev → project → **Environment variables** → thêm từng biến cho môi trường
  `preview` và `production` (visibility _Plain text_), hoặc `npx eas-cli env:create`.

`EXPO_PUBLIC_PGS_APP_ID` được config plugin `modules/play-games/app.plugin.js` ghi vào
`res/values/games-ids.xml` và meta-data `com.google.android.gms.games.APP_ID` lúc prebuild.

## 6. Kiểm tra

1. Cài APK `preview` bằng tài khoản tester → app tự đăng nhập (hiện pop-up Play Games).
2. Thắng màn 1 → thông báo "Bước đầu".
3. Thắng màn 5, chơi daily → mở Bảng xếp hạng thấy điểm.
4. Gỡ app, cài lại → tiến độ được khôi phục từ Saved Games.
