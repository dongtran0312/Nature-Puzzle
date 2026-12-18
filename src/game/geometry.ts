/** Kiểu hình học dùng chung cho logic game (thuần TS, không import React Native). */
export type Vec = { x: number; y: number };

export type Segment = { kind: 'L'; to: Vec } | { kind: 'C'; c1: Vec; c2: Vec; to: Vec };

export type PathData = { start: Vec; segments: Segment[] };

export type Rect = { x: number; y: number; w: number; h: number };

/** Đảo chiều một đường (giữ nguyên hình dạng). */
export function reversePath(path: PathData): PathData {
  const points: Vec[] = [path.start, ...path.segments.map((s) => s.to)];
  const segments: Segment[] = [];
  for (let i = path.segments.length - 1; i >= 0; i--) {
    const seg = path.segments[i];
    const from = points[i];
    segments.push(
      seg.kind === 'L' ? { kind: 'L', to: from } : { kind: 'C', c1: seg.c2, c2: seg.c1, to: from },
    );
  }
  return { start: points[points.length - 1], segments };
}

/** Rải điểm trên đường (để test / hit-test thô). */
export function flattenPath(path: PathData, stepsPerCurve = 16): Vec[] {
  const out: Vec[] = [path.start];
  let p0 = path.start;
  for (const seg of path.segments) {
    if (seg.kind === 'L') {
      out.push(seg.to);
    } else {
      for (let i = 1; i <= stepsPerCurve; i++) {
        const t = i / stepsPerCurve;
        const mt = 1 - t;
        const a = mt * mt * mt;
        const b = 3 * mt * mt * t;
        const c = 3 * mt * t * t;
        const d = t * t * t;
        out.push({
          x: a * p0.x + b * seg.c1.x + c * seg.c2.x + d * seg.to.x,
          y: a * p0.y + b * seg.c1.y + c * seg.c2.y + d * seg.to.y,
        });
      }
    }
    p0 = seg.to;
  }
  return out;
}

/** Diện tích có dấu (công thức shoelace). */
export function polygonArea(points: Vec[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const q = points[(i + 1) % points.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum / 2;
}
