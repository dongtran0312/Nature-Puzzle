import {
  Atlas,
  Canvas,
  Group,
  Image,
  Path,
  Rect,
  RoundedRect,
  Skia,
  useRSXformBuffer,
  type SkImage,
  type SkRSXform,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { WinEffect as WinEffectKind } from '@/data/models';

import { WinEffect } from './components/WinEffect';
import { interiorEdgePaths, type PuzzleShape } from './pieceGenerator';
import {
  beginDrag,
  cancelDrag,
  DROP_NONE,
  endDrag,
  hitTest,
  isInTray,
  moveDrag,
  panBoard,
  rotatePiece,
  scrollTray,
  STATE_DRAG,
  STATE_FLOAT,
  STATE_LOCKED,
  STATE_TRAY,
  step,
  traySlotCenterX,
  trayCenterY,
  zoomAround,
  type PuzzleState,
  ZOOM_MIN_PIECES,
} from './puzzleState';
import type { PieceAtlas } from './renderPieces';
import type { PuzzleController } from './usePuzzleController';

export type DropEvent = { result: number; id: number; locked: number; total: number };

type Props = {
  shape: PuzzleShape;
  atlas: PieceAtlas;
  source: SkImage;
  controller: PuzzleController;
  ghostOpacity: number;
  accentColor: string;
  winEffect: WinEffectKind;
  trayHeight: number;
  trayColor: string;
  onPick: (id: number) => void;
  onDrop: (e: DropEvent) => void;
  onRotate: (id: number) => void;
};

const MODE_NONE = 0;
const MODE_DRAG = 1;
const MODE_SCROLL = 2;
/** Giữ lâu hơn ngưỡng này trên mảnh trong khay thì kéo ngang cũng nhặt mảnh (không cuộn). */
const HOLD_MS = 220;
const EDGE_SCROLL = 14;

function setXform(
  val: SkRSXform,
  k: number,
  angleDeg: number,
  cx: number,
  cy: number,
  sw: number,
  sh: number,
): void {
  'worklet';
  const r = (angleDeg * Math.PI) / 180;
  const sc = k * Math.cos(r);
  const ss = k * Math.sin(r);
  val.set(sc, ss, cx - (sc * sw) / 2 + (ss * sh) / 2, cy - (ss * sw) / 2 - (sc * sh) / 2);
}

function hide(val: SkRSXform): void {
  'worklet';
  val.set(0, 0, -10000, -10000);
}

export function PuzzleCanvas({
  shape,
  atlas,
  source,
  controller,
  ghostOpacity,
  accentColor,
  winEffect,
  trayHeight,
  trayColor,
  onPick,
  onDrop,
  onRotate,
}: Props) {
  const { S, tick, preview, glow, celebrate } = controller;
  const n = shape.pieces.length;
  const sw = atlas.spriteW;
  const sh = atlas.spriteH;
  const invRs = 1 / atlas.renderScale;

  // Nét lưới theo đúng hình mảnh ghép (tai lồi / rãnh lõm), không phải ô vuông (D-027).
  const gridPath = useMemo(() => {
    const b = Skia.PathBuilder.Make();
    for (const e of interiorEdgePaths(shape)) {
      b.moveTo(e.start.x, e.start.y);
      for (const seg of e.segments) {
        if (seg.kind === 'L') b.lineTo(seg.to.x, seg.to.y);
        else b.cubicTo(seg.c1.x, seg.c1.y, seg.c2.x, seg.c2.y, seg.to.x, seg.to.y);
      }
    }
    return b.detach();
  }, [shape]);

  // ---- Vòng lặp animation (UI thread) ----
  useFrameCallback((info) => {
    'worklet';
    const s = S.value;
    if (!s) return;
    if (step(s, info.timeSincePreviousFrame ?? 16)) tick.set(tick.value + 1);
  });

  // ---- Transform của 4 lớp mảnh (mỗi lớp một <Atlas>, mảnh không thuộc lớp thì ẩn) ----
  const fill = (val: SkRSXform, i: number, layer: number) => {
    'worklet';
    const s = S.value;
    if (!s || s.state[i] !== layer) return hide(val);
    if (layer === STATE_TRAY) {
      if (s.slot[i] < 0) return hide(val);
      return setXform(
        val,
        s.ts * invRs * 0.82,
        s.ang[i],
        traySlotCenterX(s, s.slot[i]),
        trayCenterY(s),
        sw,
        sh,
      );
    }
    if (layer === STATE_DRAG) {
      return setXform(val, s.s0 * s.zoom * invRs * 1.04, s.ang[i], s.sx, s.sy, sw, sh);
    }
    return setXform(val, invRs, s.ang[i], s.dx[i], s.dy[i], sw, sh);
  };
  // `tick` phải xuất hiện trực tiếp trong từng closure để buffer đăng ký theo dõi.
  const floatXf = useRSXformBuffer(n, (val, i) => {
    'worklet';
    if (tick.value >= 0) fill(val, i, STATE_FLOAT);
  });
  const lockedXf = useRSXformBuffer(n, (val, i) => {
    'worklet';
    if (tick.value >= 0) fill(val, i, STATE_LOCKED);
  });
  const trayXf = useRSXformBuffer(n, (val, i) => {
    'worklet';
    if (tick.value >= 0) fill(val, i, STATE_TRAY);
  });
  const dragXf = useRSXformBuffer(n, (val, i) => {
    'worklet';
    if (tick.value >= 0) fill(val, i, STATE_DRAG);
  });

  const boardTransform = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    if (!s) return [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }];
    return [
      { translateX: s.boardX + s.panX },
      { translateY: s.boardY + s.panY },
      { scale: s.s0 * s.zoom },
    ];
  });
  const hairline = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    return s ? 1.2 / (s.s0 * s.zoom) : 1;
  });
  const boardFrame = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    return s
      ? Skia.RRectXY(Skia.XYWHRect(s.boardX, s.boardY, s.viewW, s.viewH), 0, 0)
      : Skia.RRectXY(Skia.XYWHRect(0, 0, 0, 0), 0, 0);
  });
  // Viền khung ôm sát mép ảnh từ bên ngoài (nét 2 px: nới 1 px mỗi phía), không chừa lề (D-030).
  const boardOutline = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    return s
      ? Skia.RRectXY(Skia.XYWHRect(s.boardX - 1, s.boardY - 1, s.viewW + 2, s.viewH + 2), 2, 2)
      : Skia.RRectXY(Skia.XYWHRect(0, 0, 0, 0), 0, 0);
  });
  const boardClip = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    return s ? Skia.XYWHRect(0, 0, s.trayW, s.trayY) : Skia.XYWHRect(0, 0, 0, 0);
  });
  const trayRect = useDerivedValue(() => {
    void tick.value; // đăng ký phụ thuộc: vẽ lại khi tick đổi
    const s = S.value;
    return s ? Skia.XYWHRect(s.trayX, s.trayY, s.trayW, s.trayH) : Skia.XYWHRect(0, 0, 0, 0);
  });
  const glowOpacity = useDerivedValue(() => glow.value * 0.45);

  // ---- Cử chỉ ----
  const g = useSharedValue({ mode: MODE_NONE, cand: -1, t0: 0, scroll0: 0, z0: 1 });

  // Trạng thái cử chỉ (UI thread). Dựng gesture ngoài component: callback chạy trên UI thread,
  // không phải lúc render, nên tách ra để React Compiler không phân tích nhầm.
  const gesture = useMemo(
    () =>
      buildGesture({
        S,
        tick,
        g,
        withZoom: n >= ZOOM_MIN_PIECES,
        onPick,
        onDrop,
        onRotate,
      }),
    [S, tick, g, n, onPick, onDrop, onRotate],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    controller.setLayout(width, height, trayHeight);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.fill} onLayout={onLayout} collapsable={false}>
        <Canvas style={styles.fill}>
          <RoundedRect rect={boardFrame} color="rgba(255,255,255,0.85)" />
          <RoundedRect rect={boardOutline} color={accentColor} style="stroke" strokeWidth={2} />
          <Group clip={boardClip}>
            <Group transform={boardTransform}>
              {ghostOpacity > 0 ? (
                <Image
                  image={source}
                  x={0}
                  y={0}
                  width={shape.width}
                  height={shape.height}
                  opacity={ghostOpacity}
                  fit="fill"
                />
              ) : null}
              <Path
                path={gridPath}
                color="rgba(0,0,0,0.28)"
                style="stroke"
                strokeWidth={hairline}
              />
              <Atlas image={atlas.image} sprites={atlas.sprites} transforms={lockedXf} />
              <Atlas image={atlas.image} sprites={atlas.sprites} transforms={floatXf} />
              <Image
                image={source}
                x={0}
                y={0}
                width={shape.width}
                height={shape.height}
                opacity={preview}
                fit="fill"
              />
              <Rect
                x={0}
                y={0}
                width={shape.width}
                height={shape.height}
                color="white"
                opacity={glowOpacity}
              />
            </Group>
            <WinEffect kind={winEffect} progress={celebrate} S={S} tick={tick} />
          </Group>
          <Rect rect={trayRect} color={trayColor} />
          <Group clip={trayRect}>
            <Atlas image={atlas.image} sprites={atlas.sprites} transforms={trayXf} />
          </Group>
          <Atlas image={atlas.image} sprites={atlas.sprites} transforms={dragXf} />
        </Canvas>
      </View>
    </GestureDetector>
  );
}

type GestureDeps = {
  S: PuzzleController['S'];
  tick: PuzzleController['tick'];
  g: SharedValue<{ mode: number; cand: number; t0: number; scroll0: number; z0: number }>;
  withZoom: boolean;
  onPick: (id: number) => void;
  onDrop: (e: DropEvent) => void;
  onRotate: (id: number) => void;
};

function buildGesture({ S, tick, g, withZoom, onPick, onDrop, onRotate }: GestureDeps) {
  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(4)
    .onBegin((e) => {
      const s = S.value;
      const st = g.value;
      st.mode = MODE_NONE;
      st.cand = -1;
      if (!s || s.paused) return;
      st.cand = hitTest(s, e.x, e.y);
      st.t0 = Date.now();
      st.scroll0 = s.scroll;
      s.scrollVel = 0;
    })
    .onStart((e) => {
      const s = S.value;
      const st = g.value;
      if (!s || s.paused) return;
      const startY = e.y - e.translationY;
      const inTray = isInTray(s, startY);
      const horizontal = Math.abs(e.translationX) > Math.abs(e.translationY);
      if (st.cand >= 0 && !(inTray && horizontal && Date.now() - st.t0 < HOLD_MS)) {
        st.mode = MODE_DRAG;
        beginDrag(s, st.cand, e.x, e.y);
        tick.set(tick.value + 1);
        scheduleOnRN(onPick, st.cand);
      } else if (inTray) {
        st.mode = MODE_SCROLL;
      }
    })
    .onUpdate((e) => {
      const s = S.value;
      const st = g.value;
      if (!s) return;
      if (st.mode === MODE_DRAG) {
        moveDrag(s, e.x, e.y);
        if (isInTray(s, e.y)) {
          if (e.x < s.trayX + 40) scrollTray(s, -EDGE_SCROLL);
          else if (e.x > s.trayX + s.trayW - 40) scrollTray(s, EDGE_SCROLL);
        }
        tick.set(tick.value + 1);
      } else if (st.mode === MODE_SCROLL) {
        scrollTray(s, st.scroll0 - e.translationX - s.scroll);
        tick.set(tick.value + 1);
      }
    })
    .onEnd((e) => {
      const s = S.value;
      const st = g.value;
      if (!s) return;
      if (st.mode === MODE_DRAG) {
        const id = s.drag;
        const result = endDrag(s);
        tick.set(tick.value + 1);
        if (result !== DROP_NONE)
          scheduleOnRN(onDrop, { result, id, locked: s.locked, total: s.n });
      } else if (st.mode === MODE_SCROLL) {
        s.scrollVel = -e.velocityX;
      }
      st.mode = MODE_NONE;
    })
    .onFinalize(() => {
      const s = S.value;
      if (s && s.drag >= 0) {
        cancelDrag(s);
        tick.set(tick.value + 1);
      }
      g.value.mode = MODE_NONE;
    });

  const tap = Gesture.Tap()
    .maxDuration(260)
    .onEnd((e, success) => {
      const s = S.value;
      if (!success || !s || s.paused) return;
      const id = hitTest(s, e.x, e.y);
      if (id >= 0 && s.state[id] !== STATE_DRAG && rotatePiece(s, id)) {
        tick.set(tick.value + 1);
        scheduleOnRN(onRotate, id);
      }
    });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      const s = S.value;
      if (s) g.value.z0 = s.zoom;
    })
    .onUpdate((e) => {
      const s = S.value;
      if (!s || s.paused) return;
      zoomAround(s, g.value.z0 * e.scale, e.focalX, e.focalY);
      tick.set(tick.value + 1);
    });

  const pan2 = Gesture.Pan()
    .minPointers(2)
    .onChange((e) => {
      const s = S.value;
      if (!s || s.paused) return;
      panBoard(s, e.changeX, e.changeY);
      tick.set(tick.value + 1);
    });

  return withZoom
    ? Gesture.Race(Gesture.Simultaneous(pinch, pan2), Gesture.Exclusive(pan, tap))
    : Gesture.Exclusive(pan, tap);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});

export type { PuzzleState };
