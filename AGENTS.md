# Nature Puzzle — hướng dẫn cho agent

**Nguồn sự thật duy nhất: [`docs/SPEC.md`](docs/SPEC.md).** Đọc hết trước khi viết code. Điểm nào SPEC chưa ghi thì hỏi chủ dự án, không tự quyết. Quyết định kỹ thuật nhỏ ghi vào [`docs/DECISIONS.md`](docs/DECISIONS.md).

- Làm tuần tự 7 giai đoạn ở SPEC §13. Hết mỗi giai đoạn: dừng, báo cáo, gửi APK `preview`.
- Không thêm tính năng ngoài phạm vi (sao, gợi ý, mua hàng thật). Không thêm thư viện ngoài SPEC §7.1 khi chưa hỏi.
- Commit nhỏ, mỗi commit một việc. Không commit keystore, ID quảng cáo thật, file bí mật.

## Expo — đừng tin trí nhớ

Project dùng **Expo SDK 58**. Đọc tài liệu đúng phiên bản: `https://docs.expo.dev/versions/v58.0.0/...` (không dùng trang `latest`). Khi không có mạng tới docs, đọc type trong `node_modules/<pkg>/build/*.d.ts`.

## Lệnh

```bash
npx expo install <package>   # LUÔN dùng thay cho npm add (thêm EXPO_OFFLINE=1 nếu api.expo.dev bị chặn)
npm run check                # lint + typecheck + jest — phải qua trước khi báo xong
npm run format               # prettier
npx expo start               # dev server (cần dev build, KHÔNG dùng Expo Go)
npx eas-cli@latest build -p android --profile preview   # APK chơi thử
```

## Quy tắc code

- `src/app/` chỉ chứa route. UI màn hình ở `src/features/`, logic game thuần TS ở `src/game/`, dịch vụ ngoài ở `src/services/` (luôn qua interface + bản Noop).
- Logic thuần (sinh mảnh, mở khóa, tính giờ, gộp save) không import React Native, có unit test cạnh file (`foo.test.ts`).
- Dữ liệu cần tái lập dùng `mulberry32` (`src/core/seededRandom.ts`), không dùng `Math.random()`.
- Vị trí mảnh khi kéo nằm trong shared value của Reanimated, không phải React state.
- Không có chuỗi hiển thị viết cứng: thêm khóa vào cả `vi.json` và `en.json`.
- Thư mục `android/`, `ios/` được sinh tự động (CNG) — không sửa tay, cấu hình qua `app.config.ts` và config plugin.
