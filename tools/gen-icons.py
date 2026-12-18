#!/usr/bin/env python3
"""Sinh icon app + adaptive icon + splash (mảnh ghép xanh có chiếc lá). Chạy: python3 tools/gen-icons.py"""

import os

from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "..", "assets", "images")
S = 1024
SS = 4  # supersampling để viền mượt
GREEN = (46, 125, 50)
LIGHT = (243, 248, 241)
LEAF = (129, 199, 132)
VEIN = (46, 125, 50)


def piece_mask(size: int, scale: float) -> Image.Image:
    """Mặt nạ một mảnh ghép: hình vuông + 2 tai lồi (trên, phải) + 1 lõm (trái)."""
    W = size * SS
    m = Image.new("L", (W, W), 0)
    d = ImageDraw.Draw(m)
    body = W * scale
    x0 = (W - body) / 2 - body * 0.06
    y0 = (W - body) / 2 + body * 0.06
    x1, y1 = x0 + body, y0 + body
    r = body * 0.08
    d.rounded_rectangle([x0, y0, x1, y1], radius=r, fill=255)
    tab = body * 0.17
    cx = (x0 + x1) / 2
    cy = (y0 + y1) / 2
    d.ellipse([cx - tab, y0 - tab * 1.55, cx + tab, y0 + tab * 0.45], fill=255)  # tai trên
    d.ellipse([x1 - tab * 0.45, cy - tab, x1 + tab * 1.55, cy + tab], fill=255)  # tai phải
    d.ellipse([x0 - tab * 0.45, cy - tab, x0 + tab * 1.55, cy + tab], fill=0)  # lõm trái
    return m


def leaf(img: Image.Image, cx: float, cy: float, length: float, color=LEAF, vein=VEIN):
    W = img.size[0]
    lay = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    w = length * 0.55
    d.ellipse([cx - w / 2, cy - length / 2, cx + w / 2, cy + length / 2], fill=color)
    d.line([cx, cy - length * 0.42, cx, cy + length * 0.62], fill=vein, width=int(length * 0.05))
    for k in (-0.2, 0.0, 0.2):
        y = cy + k * length
        for sgn in (-1, 1):
            d.line([cx, y, cx + sgn * w * 0.32, y - length * 0.14], fill=vein, width=int(length * 0.03))
    lay = lay.rotate(-30, center=(cx, cy), resample=Image.BICUBIC)
    img.alpha_composite(lay)


def render(size: int, scale: float, bg, piece_color, with_leaf=True, leaf_color=LEAF, vein=VEIN):
    W = size * SS
    img = Image.new("RGBA", (W, W), bg)
    mask = piece_mask(size, scale)
    if bg[3] > 0:
        shadow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
        shadow.paste((0, 0, 0, 70), (0, int(W * 0.015)), mask)
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(W * 0.01)))
    fill = Image.new("RGBA", (W, W), piece_color)
    img.paste(fill, (0, 0), mask)
    if with_leaf:
        leaf(img, W * 0.47, W * 0.55, W * scale * 0.62, leaf_color, vein)
    return img.resize((size, size), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    # Icon chính (nền sáng).
    render(S, 0.58, LIGHT + (255,), GREEN + (255,)).convert("RGB").save(os.path.join(OUT, "icon.png"))
    # Adaptive: nội dung nằm trong vùng an toàn 66%.
    render(S, 0.42, (0, 0, 0, 0), GREEN + (255,)).save(os.path.join(OUT, "android-icon-foreground.png"))
    Image.new("RGB", (S, S), LIGHT).save(os.path.join(OUT, "android-icon-background.png"))
    mono = render(S, 0.42, (0, 0, 0, 0), (255, 255, 255, 255), leaf_color=(0, 0, 0, 0), vein=(0, 0, 0, 0))
    mono.save(os.path.join(OUT, "android-icon-monochrome.png"))
    render(S, 0.7, (0, 0, 0, 0), GREEN + (255,)).save(os.path.join(OUT, "splash-icon.png"))
    render(48, 0.6, LIGHT + (255,), GREEN + (255,)).save(os.path.join(OUT, "favicon.png"))
    print("icons OK")


if __name__ == "__main__":
    main()
