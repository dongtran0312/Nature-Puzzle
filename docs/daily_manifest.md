# Thử thách hàng ngày — manifest & host ảnh

App tải `${EXPO_PUBLIC_DAILY_BASE_URL}/daily/manifest.json` (HTTPS, host tĩnh: Cloudflare R2,
Firebase Hosting…). Không cần backend.

## Định dạng

```json
{
  "schemaVersion": 1,
  "entries": [
    {
      "date": "2027-01-01",
      "imageUrl": "https://cdn.example.com/daily/2027-01-01.webp",
      "sha256": "64 ký tự hex của file ảnh",
      "title": { "vi": "Hồ sương sớm", "en": "Misty lake" },
      "cols": 6,
      "rows": 8,
      "rotation": false,
      "timeLimitSec": 480,
      "previewLimit": 2
    }
  ]
}
```

- `date` theo **UTC**, dạng `YYYY-MM-DD`. Liệt kê trước **tối thiểu 60 ngày**.
- `imageUrl` phải là `https://`. Ảnh WebP dọc 3:4 (khuyến nghị 1536×2048), dưới 600 KB.
- `sha256`: `sha256sum anh.webp` (chữ thường hay hoa đều được).
- Các trường `cols`…`previewLimit` không bắt buộc. Mặc định là 6×8, không xoay, 8 phút, 2 lượt xem.
- App bỏ qua mục sai định dạng (không làm hỏng cả manifest).

## Hành vi app

| Tình huống                                       | Ảnh                      | Nhãn        | Gửi điểm BXH                  |
| ------------------------------------------------ | ------------------------ | ----------- | ----------------------------- |
| Có mạng, ngày có trong manifest, SHA khớp        | ảnh manifest             | —           | Có (lượt hoàn thành đầu tiên) |
| Không mạng nhưng ảnh hôm nay đã được tải sẵn     | ảnh đã cache             | —           | Có                            |
| Có mạng, ngày **không** có trong manifest        | ảnh dự phòng `seed % 14` | —           | Có (mọi người cùng ảnh)       |
| Không mạng và không có cache / SHA sai / tải lỗi | ảnh dự phòng `seed % 14` | Ngoại tuyến | Không                         |

- Seed = `YYYYMMDD` (số nguyên), dùng cho cả cắt mảnh lẫn thứ tự xáo.
- App tải sẵn ảnh hôm nay và ngày mai, giữ tối đa 7 ảnh trong `documentDirectory/daily/`.

## Tạo manifest nhanh

```bash
for f in daily/*.webp; do d=$(basename "$f" .webp); echo "$d $(sha256sum "$f" | cut -d' ' -f1)"; done
```
