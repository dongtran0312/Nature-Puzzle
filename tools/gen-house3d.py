#!/usr/bin/env python3
"""Ghép ngôi nhà 3D thành một trang HTML chạy offline trong WebView (D-038).

Đầu vào: tools/house3d/scene.html, three.js r128 (devDependency `three`), ảnh màn chơi.
Đầu ra: src/features/house/house3d.generated.ts (chuỗi HTML). Chạy lại khi đổi cảnh hoặc ảnh màn:
    npm run gen:house3d
"""
import base64
import io
import json
import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCENE = ROOT / 'tools' / 'house3d' / 'scene.html'
THREE = ROOT / 'node_modules' / 'three' / 'build' / 'three.min.js'
LEVELS = ROOT / 'assets' / 'config' / 'levels.json'
OUT = ROOT / 'src' / 'features' / 'house' / 'house3d.generated.ts'


def thumb_key(image: str) -> str:
    # "images/themes/forest/1.webp" -> "forest/1"
    return image.replace('images/themes/', '').rsplit('.', 1)[0]


def main() -> None:
    levels = json.loads(LEVELS.read_text())
    items = levels['levels'] if isinstance(levels, dict) else levels
    thumbs = {}
    for lv in items:
        src = ROOT / 'assets' / lv['image']
        im = Image.open(src).convert('RGB')
        im.thumbnail((192, 256), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'JPEG', quality=72, optimize=True, progressive=True)
        thumbs[thumb_key(lv['image'])] = 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()
    three = THREE.read_text().replace('</script', '<\\/script')
    html = SCENE.read_text()
    html = html.replace('/*THREE*/', three, 1).replace('/*THUMBS*/', json.dumps(thumbs), 1)
    OUT.write_text(
        '// Tệp sinh tự động bởi tools/gen-house3d.py — đừng sửa tay. Xem D-038.\n'
        '// three.js r128 (MIT, © 2010-2021 three.js authors) được nhúng bên trong.\n'
        '/* eslint-disable */\n'
        f'export const HOUSE3D_HTML = {json.dumps(html)};\n'
    )
    print(f'{OUT.relative_to(ROOT)}: {OUT.stat().st_size // 1024} KB, {len(thumbs)} ảnh')


if __name__ == '__main__':
    main()
