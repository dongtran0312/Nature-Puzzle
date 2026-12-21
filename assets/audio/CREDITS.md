# Âm thanh — nguồn & giấy phép

Toàn bộ nhạc nền (`music/*.ogg`) và hiệu ứng (`sfx/*.ogg`) được **tự tạo bằng chương trình**.
Nhạc nền có giai điệu: `tools/gen-music.py` (vòng hợp âm, rải hợp âm, giai điệu ngũ cung, bass, lớp âm thanh
thiên nhiên). Hiệu ứng và lớp thiên nhiên: `tools/gen-audio.py` (sóng sin + nhiễu lọc bằng numpy).
Mã hoá OGG Vorbis bằng ffmpeg.
Không dùng mẫu âm thanh của bên thứ ba.

Giấy phép: **CC0 1.0** (dành cho phạm vi công cộng).

Muốn thay bằng file khác: chỉ dùng file CC0 hoặc tự tạo, ghi nguồn vào đây, giữ tên file,
nhạc < 1,5 MB và lặp liền mạch, hiệu ứng < 300 KB, rồi chạy `npm run check:assets`.
Chạy lại: `npm run gen:music` (nhạc nền), `python3 tools/gen-audio.py --force` (hiệu ứng; lệnh này cũng ghi đè nhạc nền bằng bản ambient cũ, nên chạy `gen:music` sau).
