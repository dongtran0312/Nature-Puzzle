/** Toạ độ các phòng trên tranh nền ngôi nhà (assets/images/ui/house.webp, khung 400×520), D-037. */
import type { ThemeId } from '@/data/models';

export const ART_W = 400;
export const ART_H = 520;

export type RoomShape = {
  /** Vùng phòng [x, y, w, h]: vùng chạm và vùng phóng to. */
  box: [number, number, number, number];
  /** Bề rộng một khung tranh (khung theo tỉ lệ 3:4). */
  fw: number;
  /** Tâm 5 khung tranh trên tường, theo thứ tự màn 1→5. */
  slots: [number, number][];
  /** Phòng mái (tam giác) hoặc nhà kính (thân + mái nhọn). */
  kind?: 'attic' | 'greenhouse';
  /** Chỗ đặt nhãn tên phòng. */
  label: [number, number];
};

export const HOUSE_ROOMS: Record<ThemeId, RoomShape> = {
  forest: {
    box: [44, 294, 106, 102],
    fw: 12,
    slots: [
      [62, 320],
      [80, 316],
      [98, 320],
      [116, 316],
      [134, 320],
    ],
    label: [97, 386],
  },
  river: {
    box: [150, 294, 55, 102],
    fw: 9,
    slots: [
      [163, 316],
      [177, 312],
      [191, 316],
      [170, 338],
      [185, 338],
    ],
    label: [177, 386],
  },
  mountain: {
    box: [44, 184, 161, 102],
    fw: 12,
    slots: [
      [112, 206],
      [130, 202],
      [148, 206],
      [166, 202],
      [184, 206],
    ],
    label: [124, 276],
  },
  sea: {
    box: [245, 294, 81, 102],
    fw: 11,
    slots: [
      [258, 316],
      [273, 312],
      [288, 316],
      [303, 312],
      [316, 316],
    ],
    label: [285, 386],
  },
  waterfall: {
    box: [205, 184, 40, 212],
    fw: 9,
    slots: [
      [216, 368],
      [230, 342],
      [216, 316],
      [230, 264],
      [216, 230],
    ],
    label: [225, 196],
  },
  flowers: {
    box: [334, 320, 60, 78],
    fw: 8,
    kind: 'greenhouse',
    slots: [
      [344, 350],
      [356, 348],
      [368, 348],
      [380, 350],
      [362, 368],
    ],
    label: [364, 392],
  },
  desert: {
    box: [245, 184, 81, 102],
    fw: 10,
    slots: [
      [258, 206],
      [272, 202],
      [286, 206],
      [300, 202],
      [314, 206],
    ],
    label: [285, 276],
  },
  snow: {
    box: [76, 86, 218, 92],
    fw: 10,
    kind: 'attic',
    slots: [
      [146, 142],
      [162, 138],
      [178, 142],
      [210, 142],
      [226, 138],
    ],
    label: [185, 102],
  },
  cave: {
    box: [44, 406, 282, 80],
    fw: 12,
    slots: [
      [120, 432],
      [140, 428],
      [160, 432],
      [200, 428],
      [220, 432],
    ],
    label: [185, 476],
  },
  aurora: {
    box: [300, 76, 84, 64],
    fw: 7,
    slots: [
      [309, 128],
      [319, 128],
      [329, 128],
      [339, 128],
      [349, 128],
    ],
    label: [342, 96],
  },
};

/** Phép phóng to: tỉ lệ k và độ dời (tx, ty) để vùng phòng nằm giữa khung nhìn. */
export function zoomFor(
  box: [number, number, number, number],
  base: number,
  viewW: number,
  viewH: number,
  pad = 8,
  maxK = 4,
): { k: number; tx: number; ty: number } {
  const [x, y, w, h] = box;
  const k = Math.min(
    maxK,
    Math.min(viewW / ((w + pad * 2) * base), viewH / ((h + pad * 2) * base)),
  );
  // Tranh nền đặt giữa khung nhìn; RN co giãn quanh tâm của tranh.
  const artW = ART_W * base;
  const artH = ART_H * base;
  const cx = (x + w / 2) * base - artW / 2;
  const cy = (y + h / 2) * base - artH / 2;
  return { k, tx: -cx * k, ty: -cy * k };
}
