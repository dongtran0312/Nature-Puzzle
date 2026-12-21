"""Ảnh Pexels cho Nature Puzzle.
thumbs: tải bản nhỏ của mọi ứng viên trong preview/pexels/candidates.json, cắt giữa 3:4, lưu 240x320 jpg.
final:  tải ảnh đã chọn (preview/pexels/chosen.json: {"đích": id}), cắt giữa 3:4, lưu 1536x2048 webp vào đường dẫn đích.
"""
import json, sys, urllib.request, io, pathlib
from PIL import Image

def get(pid, h):
    url = f"https://images.pexels.com/photos/{pid}/pexels-photo-{pid}.jpeg?auto=compress&cs=tinysrgb&h={h}"
    req = urllib.request.Request(url, headers={"User-Agent": "nature-puzzle-asset-fetch"})
    return Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert("RGB")

def crop34(im):
    w, h = im.size
    tw = min(w, h * 3 // 4); th = tw * 4 // 3
    l = (w - tw) // 2; t = (h - th) // 2
    return im.crop((l, t, l + tw, t + th))

mode, root = sys.argv[1], pathlib.Path(sys.argv[2])
report = []
if mode == "thumbs":
    cfg = json.loads((root / "candidates.json").read_text())
    out = root / "thumbs"; out.mkdir(exist_ok=True)
    for lvl, ids in cfg["levels"].items():
        for pid in ids:
            try:
                im = get(pid, 640)
                crop34(im).resize((240, 320), Image.LANCZOS).save(out / f"L{lvl}_{pid}.jpg", "JPEG", quality=82)
                report.append({"level": lvl, "id": pid, "ok": True, "aspect": round(im.size[0] / im.size[1], 3)})
            except Exception as e:  # noqa: BLE001
                report.append({"level": lvl, "id": pid, "ok": False, "err": str(e)[:120]})
    (root / "thumbs-report.json").write_text(json.dumps(report, indent=1))
else:
    chosen = json.loads((root / "chosen.json").read_text())
    for dest, pid in chosen.items():
        try:
            im = crop34(get(pid, 2800))
            if im.size[0] < 1536:
                report.append({"dest": dest, "id": pid, "warn": f"nhỏ {im.size}"})
            p = pathlib.Path(dest); p.parent.mkdir(parents=True, exist_ok=True)
            im.resize((1536, 2048), Image.LANCZOS).save(p, "WEBP", quality=84)
            report.append({"dest": dest, "id": pid, "ok": True})
        except Exception as e:  # noqa: BLE001
            report.append({"dest": dest, "id": pid, "ok": False, "err": str(e)[:120]})
    (root / "final-report.json").write_text(json.dumps(report, indent=1, ensure_ascii=False))
print(json.dumps(report, indent=1, ensure_ascii=False))
