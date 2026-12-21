"""Tải ảnh Pexels theo preview/pexels/candidates.json, cắt giữa 3:4, lưu 1536x2048 webp + ảnh thu nhỏ."""
import json, sys, urllib.request, io, pathlib
from PIL import Image

root = pathlib.Path(sys.argv[1])
cfg = json.loads((root / "candidates.json").read_text())
out = root / "img"; out.mkdir(exist_ok=True)
done = {p.name for p in out.glob("L*.webp")}
report = []
for lvl, ids in cfg["levels"].items():
    for pid in ids:
        if f"L{lvl}_{pid}.webp" in done:
            continue
        url = f"https://images.pexels.com/photos/{pid}/pexels-photo-{pid}.jpeg?auto=compress&cs=tinysrgb&h=2800"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "nature-puzzle-asset-fetch"})
            data = urllib.request.urlopen(req, timeout=60).read()
            im = Image.open(io.BytesIO(data)).convert("RGB")
            w, h = im.size
            tw = min(w, h * 3 // 4); th = tw * 4 // 3
            left = (w - tw) // 2; top = (h - th) // 2
            im = im.crop((left, top, left + tw, top + th)).resize((1536, 2048), Image.LANCZOS)
            im.save(out / f"L{lvl}_{pid}.webp", "WEBP", quality=85)
            im.resize((240, 320), Image.LANCZOS).save(out / f"thumb_L{lvl}_{pid}.jpg", "JPEG", quality=80)
            report.append({"level": lvl, "id": pid, "ok": True, "orig": [w, h]})
        except Exception as e:  # noqa: BLE001
            report.append({"level": lvl, "id": pid, "ok": False, "err": str(e)[:200]})
(root / "report.json").write_text(json.dumps(report, indent=1))
print(json.dumps(report, indent=1))
