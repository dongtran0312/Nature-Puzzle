#!/usr/bin/env python3
"""
Sinh ảnh PLACEHOLDER (SPEC §10) đúng kích thước & đường dẫn, để sau chỉ cần chép đè ảnh thật.
- assets/images/themes/<theme>/<1..5>.webp   1536x2048, WebP q85
- assets/images/daily_fallback/<1..14>.webp  1536x2048
- assets/images/ui/cover_<theme>.webp         600x800
Ảnh có nhiều chi tiết (đồi, cây, chấm màu) để vẫn ghép được khi chơi thử.
Chạy: python3 tools/gen-placeholders.py [--force]   (mặc định KHÔNG ghi đè file đã có)
"""
import json, math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
FORCE = '--force' in sys.argv
W, H = 1536, 2048

PALETTES = {
    'forest':    [(24, 64, 40), (46, 125, 50), (129, 199, 132), (255, 202, 40), (191, 54, 12)],
    'river':     [(13, 71, 161), (2, 136, 209), (128, 222, 234), (85, 139, 47), (255, 241, 118)],
    'mountain':  [(62, 39, 35), (121, 85, 72), (161, 136, 127), (236, 239, 241), (104, 159, 56)],
    'sea':       [(0, 77, 64), (0, 151, 167), (178, 235, 242), (255, 224, 178), (255, 112, 67)],
    'waterfall': [(0, 77, 64), (0, 137, 123), (178, 223, 219), (240, 244, 195), (66, 165, 245)],
    'flowers':   [(136, 14, 79), (216, 27, 96), (248, 187, 208), (255, 235, 59), (126, 87, 194)],
    'desert':    [(191, 54, 12), (239, 108, 0), (255, 204, 128), (255, 241, 118), (93, 64, 55)],
    'snow':      [(13, 71, 161), (100, 181, 246), (227, 242, 253), (255, 255, 255), (55, 71, 79)],
    'cave':      [(26, 35, 126), (69, 39, 160), (179, 157, 219), (255, 213, 79), (38, 50, 56)],
    'aurora':    [(26, 35, 126), (0, 105, 92), (105, 240, 174), (234, 128, 252), (13, 20, 33)],
}
THEMES = list(PALETTES.keys())


def font(size):
    for path in ['/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
                 '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf']:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def mix(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def scene(w, h, palette, seed, label, sub):
    rnd = random.Random(seed)
    img = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(img)
    sky_top, sky_bot = palette[0], palette[2]
    for y in range(h):
        d.line([(0, y), (w, y)], fill=mix(sky_top, sky_bot, y / h))
    s = w / 1536
    # vầng sáng
    cx, cy, r = rnd.uniform(0.2, 0.8) * w, rnd.uniform(0.1, 0.3) * h, rnd.uniform(90, 160) * s
    for k in range(8, 0, -1):
        d.ellipse([cx - r * k / 4, cy - r * k / 4, cx + r * k / 4, cy + r * k / 4],
                  fill=mix(palette[3], sky_top, k / 9))
    # các lớp đồi
    layers = 6
    for li in range(layers):
        base = h * (0.3 + li * 0.11)
        col = mix(palette[1], palette[0], li / layers) if li % 2 else mix(palette[4], palette[1], li / layers)
        pts = [(0, h)]
        phase, amp, freq = rnd.uniform(0, 6.28), rnd.uniform(40, 140) * s, rnd.uniform(1.5, 4.5)
        for x in range(0, w + 16, 16):
            y = base + math.sin(x / w * freq * 6.28 + phase) * amp + math.sin(x / w * 17 + phase * 2) * amp * 0.25
            pts.append((x, y))
        pts.append((w, h))
        d.polygon(pts, fill=col)
        # cây / đá trên mỗi lớp
        for _ in range(rnd.randint(10, 22)):
            x = rnd.uniform(0, w)
            y = base + math.sin(x / w * freq * 6.28 + phase) * amp + rnd.uniform(0, 60 * s)
            t = rnd.uniform(30, 90) * s
            c = mix(palette[rnd.randint(0, 4)], (0, 0, 0), rnd.uniform(0, 0.35))
            if rnd.random() < 0.6:
                d.polygon([(x, y - t * 1.6), (x - t * 0.6, y), (x + t * 0.6, y)], fill=c)
            else:
                d.ellipse([x - t * 0.6, y - t * 0.6, x + t * 0.6, y + t * 0.6], fill=c)
    # chấm màu (hoa, đá, sao) rải khắp khung
    for _ in range(900):
        x, y = rnd.uniform(0, w), rnd.uniform(0, h)
        r = rnd.uniform(2, 9) * s
        d.ellipse([x - r, y - r, x + r, y + r], fill=palette[rnd.randint(0, 4)])
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    d = ImageDraw.Draw(img)
    # số màn lớn + nhãn
    f = font(int(420 * s))
    bbox = d.textbbox((0, 0), label, font=f)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tx, ty = (w - tw) / 2, h * 0.42 - th / 2
    d.text((tx, ty), label, font=f, fill=(255, 255, 255), stroke_width=int(14 * s), stroke_fill=(0, 0, 0))
    f2 = font(int(64 * s))
    bbox = d.textbbox((0, 0), sub, font=f2)
    d.text(((w - (bbox[2] - bbox[0])) / 2, ty + th + 80 * s), sub, font=f2, fill=(255, 255, 255),
           stroke_width=int(5 * s), stroke_fill=(0, 0, 0))
    return img


def save(img, rel):
    path = os.path.join(ROOT, 'assets', rel)
    if os.path.exists(path) and not FORCE:
        return False
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, 'WEBP', quality=85, method=6)
    return True


def main():
    levels = json.load(open(os.path.join(ROOT, 'assets/config/levels.json')))['levels']
    n = 0
    for lv in levels:
        img = scene(W, H, PALETTES[lv['themeId']], lv['seed'], str(lv['id']),
                    f"{lv['themeId']} {lv['indexInTheme']}/5 · {lv['cols']}x{lv['rows']}")
        n += save(img, lv['image'])
    for i in range(1, 15):
        th = THEMES[(i - 1) % len(THEMES)]
        n += save(scene(W, H, PALETTES[th], 900000 + i, f'D{i}', 'daily · offline'),
                  f'images/daily_fallback/{i}.webp')
    for th in THEMES:
        n += save(scene(600, 800, PALETTES[th], sum(map(ord, th)), '', th), f'images/ui/cover_{th}.webp')
    print(f'wrote {n} images')


if __name__ == '__main__':
    main()
