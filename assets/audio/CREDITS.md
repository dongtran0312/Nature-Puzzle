# Âm thanh — nguồn & giấy phép

Toàn bộ nhạc nền (`music/*.ogg`) và hiệu ứng (`sfx/*.ogg`) được **tự tạo bằng chương trình**
với `tools/gen-audio.py` (tổng hợp sóng sin + nhiễu lọc bằng numpy, mã hoá OGG Vorbis bằng ffmpeg).
Không dùng mẫu âm thanh của bên thứ ba.

Giấy phép: **CC0 1.0** (dành cho phạm vi công cộng).

Muốn thay bằng file khác: chỉ dùng file CC0 hoặc tự tạo, ghi nguồn vào đây, giữ tên file,
nhạc < 1,5 MB và lặp liền mạch, hiệu ứng < 300 KB, rồi chạy `npm run check:assets`.
Chạy lại generator: `python3 tools/gen-audio.py --force`.
