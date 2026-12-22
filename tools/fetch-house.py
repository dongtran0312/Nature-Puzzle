"""Ảnh Pexels cho ngôi nhà của ông: tải bản xem trước (rộng 640, giữ nguyên tỉ lệ) của mọi ứng viên trong preview/house/candidates.json."""
import json, sys, urllib.request, io, pathlib
from PIL import Image

root = pathlib.Path(sys.argv[1])
cfg = json.loads((root / "candidates.json").read_text())
out = root / "thumbs"; out.mkdir(exist_ok=True)
report = []
for room, ids in cfg["rooms"].items():
    for pid in ids:
        url = f"https://images.pexels.com/photos/{pid}/pexels-photo-{pid}.jpeg?auto=compress&cs=tinysrgb&w=1280"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "nature-puzzle-asset-fetch"})
            im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert("RGB")
            w, h = im.size
            im.resize((640, round(640 * h / w)), Image.LANCZOS).save(out / f"{room}_{pid}.jpg", "JPEG", quality=82)
            report.append({"room": room, "id": pid, "ok": True, "w": w, "h": h})
        except Exception as e:  # noqa: BLE001
            report.append({"room": room, "id": pid, "ok": False, "err": str(e)[:120]})
(root / "thumbs-report.json").write_text(json.dumps(report, indent=1))
print(json.dumps(report, indent=1))
