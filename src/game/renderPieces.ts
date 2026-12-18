import {
  BlurStyle,
  ClipOp,
  PaintStyle,
  Skia,
  type SkImage,
  type SkPath,
  type SkRect,
} from '@shopify/react-native-skia';

import type { PathData } from './geometry';
import type { PuzzleShape } from './pieceGenerator';

/**
 * Cắt ảnh thành các mảnh MỘT LẦN khi load màn (SPEC §3.2): mỗi mảnh được clip bằng SkPath,
 * thêm bóng đổ nhẹ và viền sáng, rồi vẽ vào một texture atlas chung. Khi chơi chỉ vẽ lại
 * sprite từ atlas (Skia <Atlas>) — không clip lại ở mỗi frame. Xem DECISIONS D-011.
 */

/** Đệm quanh mỗi mảnh cho bóng đổ & viền (px ảnh gốc). */
const PAD = 8;
/** Kích thước texture tối đa an toàn trên GPU di động. */
const MAX_TEXTURE = 4096;

export type PieceAtlas = {
  image: SkImage;
  /** Vùng sprite của mảnh i trong atlas. */
  sprites: SkRect[];
  /** Kích thước sprite (px atlas). */
  spriteW: number;
  spriteH: number;
  /** px atlas trên px ảnh gốc. */
  renderScale: number;
  dispose: () => void;
};

export function toSkPath(data: PathData): SkPath {
  const b = Skia.PathBuilder.Make();
  b.moveTo(data.start.x, data.start.y);
  for (const seg of data.segments) {
    if (seg.kind === 'L') b.lineTo(seg.to.x, seg.to.y);
    else b.cubicTo(seg.c1.x, seg.c1.y, seg.c2.x, seg.c2.y, seg.to.x, seg.to.y);
  }
  b.close();
  return b.detach();
}

export function renderPieceAtlas(source: SkImage, shape: PuzzleShape): PieceAtlas {
  const bw = shape.cellW + 2 * shape.margin + 2 * PAD;
  const bh = shape.cellH + 2 * shape.margin + 2 * PAD;
  const renderScale = Math.min(1, MAX_TEXTURE / (bw * shape.cols), MAX_TEXTURE / (bh * shape.rows));
  const spriteW = Math.ceil(bw * renderScale);
  const spriteH = Math.ceil(bh * renderScale);
  const atlasW = spriteW * shape.cols;
  const atlasH = spriteH * shape.rows;

  const surface = Skia.Surface.MakeOffscreen(atlasW, atlasH) ?? Skia.Surface.Make(atlasW, atlasH);
  if (!surface) throw new Error('renderPieceAtlas: cannot create surface');
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('transparent'));

  // Ảnh nguồn có thể khác kích thước ảnh gốc của shape (vd. daily): co về đúng hệ toạ độ shape.
  const srcScaleX = source.width() / shape.width;
  const srcScaleY = source.height() / shape.height;
  const imagePaint = Skia.Paint();
  imagePaint.setAntiAlias(true);

  const shadowPaint = Skia.Paint();
  shadowPaint.setAntiAlias(true);
  shadowPaint.setColor(Skia.Color('rgba(0,0,0,0.38)'));
  shadowPaint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 3, true));

  const strokePaint = Skia.Paint();
  strokePaint.setAntiAlias(true);
  strokePaint.setStyle(PaintStyle.Stroke);
  strokePaint.setColor(Skia.Color('rgba(255,255,255,0.6)'));
  // ~1px trên màn hình: bảng thường hiển thị ảnh ở tỉ lệ 0,25–0,5.
  strokePaint.setStrokeWidth(2.5);

  const sprites: SkRect[] = [];
  for (const piece of shape.pieces) {
    const ox = piece.col * spriteW;
    const oy = piece.row * spriteH;
    sprites.push(Skia.XYWHRect(ox, oy, spriteW, spriteH));
    const path = toSkPath(piece.path);

    canvas.save();
    canvas.translate(ox, oy);
    canvas.scale(renderScale, renderScale);
    canvas.translate(-piece.bounds.x + PAD, -piece.bounds.y + PAD);

    canvas.save();
    canvas.translate(2, 3);
    canvas.drawPath(path, shadowPaint);
    canvas.restore();

    canvas.save();
    canvas.clipPath(path, ClipOp.Intersect, true);
    canvas.drawImageRect(
      source,
      Skia.XYWHRect(
        piece.bounds.x * srcScaleX,
        piece.bounds.y * srcScaleY,
        piece.bounds.w * srcScaleX,
        piece.bounds.h * srcScaleY,
      ),
      Skia.XYWHRect(piece.bounds.x, piece.bounds.y, piece.bounds.w, piece.bounds.h),
      imagePaint,
    );
    canvas.restore();

    canvas.drawPath(path, strokePaint);
    canvas.restore();
  }

  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  // Ảnh GPU gắn với context của JS thread → chép sang ảnh raster để vẽ trên UI thread.
  const image = snapshot.makeNonTextureImage() ?? snapshot;
  if (image !== snapshot) snapshot.dispose();
  surface.dispose();

  return {
    image,
    sprites,
    spriteW,
    spriteH,
    renderScale,
    dispose: () => image.dispose(),
  };
}

/** Kích thước sprite theo px ảnh gốc (để tính tỉ lệ RSXform). */
export function spriteSizeInBoard(atlas: PieceAtlas): { w: number; h: number } {
  return { w: atlas.spriteW / atlas.renderScale, h: atlas.spriteH / atlas.renderScale };
}
