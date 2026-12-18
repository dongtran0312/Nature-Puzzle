import { createPicture, Picture, Skia, type SkPaint } from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { mulberry32 } from '@/core/seededRandom';
import type { WinEffect as WinEffectKind } from '@/data/models';

import type { PuzzleState } from '../puzzleState';

/**
 * Hiệu ứng thắng theo chủ đề (SPEC §3.4): hạt rơi/bay trên bảng trong 1,5 giây.
 * Mỗi frame ghi lại một SkPicture trên UI thread — không qua React state.
 */
type Motion = 'fall' | 'rise' | 'drift' | 'twinkle' | 'burst';

const STYLES: Record<
  WinEffectKind,
  { colors: string[]; motion: Motion; count: number; size: [number, number]; ellipse?: boolean }
> = {
  leaves: {
    colors: ['#2E7D32', '#66BB6A', '#F9A825', '#D84315'],
    motion: 'fall',
    count: 46,
    size: [6, 11],
    ellipse: true,
  },
  water: { colors: ['#4FC3F7', '#81D4FA', '#E1F5FE'], motion: 'fall', count: 60, size: [2.5, 5] },
  mist: {
    colors: ['rgba(255,255,255,0.55)', 'rgba(236,239,241,0.5)'],
    motion: 'drift',
    count: 22,
    size: [24, 46],
  },
  bubbles: {
    colors: ['rgba(178,235,242,0.9)', 'rgba(255,255,255,0.85)'],
    motion: 'rise',
    count: 44,
    size: [4, 10],
  },
  petals: {
    colors: ['#F48FB1', '#F8BBD0', '#FFF59D', '#CE93D8'],
    motion: 'fall',
    count: 50,
    size: [5, 9],
    ellipse: true,
  },
  sand: { colors: ['#FFCC80', '#FFB74D', '#FFE0B2'], motion: 'drift', count: 80, size: [1.5, 3.5] },
  snow: { colors: ['#FFFFFF', '#E3F2FD'], motion: 'fall', count: 70, size: [2.5, 6] },
  fireflies: {
    colors: ['#FFF176', '#FFEE58', '#DCE775'],
    motion: 'twinkle',
    count: 36,
    size: [2.5, 5],
  },
  stars: { colors: ['#FFFFFF', '#B39DDB', '#80DEEA'], motion: 'burst', count: 50, size: [2, 5] },
};

type Props = {
  kind: WinEffectKind;
  progress: SharedValue<number>;
  S: SharedValue<PuzzleState | null>;
  tick: SharedValue<number>;
};

export function WinEffect({ kind, progress, S, tick }: Props) {
  const style = STYLES[kind];
  const particles = useMemo(() => {
    const rng = mulberry32(kind.length * 7919 + style.count);
    return Array.from({ length: style.count }, () => [
      rng(), // x
      rng(), // y / pha
      style.size[0] + rng() * (style.size[1] - style.size[0]),
      Math.floor(rng() * style.colors.length),
      rng() * 2 - 1, // lắc ngang
      0.6 + rng() * 0.8, // tốc độ
    ]);
  }, [kind, style]);
  const paints = useMemo(
    () =>
      style.colors.map((c) => {
        const p: SkPaint = Skia.Paint();
        p.setAntiAlias(true);
        p.setColor(Skia.Color(c));
        return p;
      }),
    [style],
  );
  const motion = style.motion;
  const ellipse = !!style.ellipse;

  const picture = useDerivedValue(() => {
    const t = progress.value;
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    tick.value;
    const s = S.value;
    return createPicture((canvas) => {
      if (!s || t <= 0 || t >= 1) return;
      const x0 = s.boardX;
      const y0 = s.boardY;
      const w = s.viewW;
      const h = s.viewH;
      const fade = t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1;
      for (let i = 0; i < particles.length; i++) {
        const [px, py, size, ci, sway, speed] = particles[i];
        let x = x0 + px * w;
        let y = y0 + py * h;
        let alpha = fade;
        if (motion === 'fall') {
          y = y0 - 20 + ((py * 0.6 + t * speed * 1.4) % 1.2) * h;
          x += Math.sin(t * 9 * speed + px * 20) * 18 * sway;
        } else if (motion === 'rise') {
          y = y0 + h + 20 - ((py * 0.6 + t * speed * 1.4) % 1.2) * h;
          x += Math.sin(t * 7 + py * 30) * 10 * sway;
        } else if (motion === 'drift') {
          x = x0 + ((px + t * speed * 0.6) % 1.1) * w;
          y += Math.sin(t * 5 + px * 12) * 12 * sway;
        } else if (motion === 'twinkle') {
          alpha = fade * (0.35 + 0.65 * Math.abs(Math.sin(t * 12 * speed + py * 40)));
          x += Math.sin(t * 4 + py * 10) * 14 * sway;
          y += Math.cos(t * 3 + px * 10) * 14 * sway;
        } else {
          const cx = x0 + w / 2;
          const cy = y0 + h / 2;
          const r = t * speed * Math.max(w, h) * 0.7;
          const a = px * Math.PI * 2;
          x = cx + Math.cos(a) * r * (0.3 + py);
          y = cy + Math.sin(a) * r * (0.3 + py);
          alpha = fade * (0.5 + 0.5 * Math.abs(Math.sin(t * 14 + i)));
        }
        const paint = paints[ci];
        paint.setAlphaf(Math.max(0, Math.min(1, alpha)));
        if (ellipse) {
          canvas.save();
          canvas.translate(x, y);
          canvas.rotate((t * 360 * sway + i * 37) % 360, 0, 0);
          canvas.drawOval(Skia.XYWHRect(-size, -size * 0.5, size * 2, size), paint);
          canvas.restore();
        } else {
          canvas.drawCircle(x, y, size, paint);
        }
      }
    });
  });

  return <Picture picture={picture} />;
}
