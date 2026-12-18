import { useCallback, useMemo, useRef } from 'react';
import { makeMutable, runOnUI, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { PieceSave } from '@/data/models';

import {
  applyLayout,
  cancelDrag,
  forceLock,
  isSolved,
  serializePieces,
  setEdgeOnly,
  type PuzzleState,
} from './puzzleState';

export type PuzzleController = {
  S: SharedValue<PuzzleState | null>;
  tick: SharedValue<number>;
  /** 0..1 — lớp ảnh mẫu phủ bảng. */
  preview: SharedValue<number>;
  /** 0..1 — vầng sáng khi thắng. */
  glow: SharedValue<number>;
  /** 0..1 — tiến trình hiệu ứng hạt khi thắng (1,5 giây). */
  celebrate: SharedValue<number>;
  /** Thay toàn bộ trạng thái (bắt đầu / chơi lại / khôi phục). */
  install: (state: PuzzleState) => void;
  setLayout: (width: number, height: number, trayHeight: number) => void;
  setPaused: (paused: boolean) => void;
  setEdgeOnly: (edgeOnly: boolean) => void;
  /** Đặt một mảnh chưa khoá vào chỗ (debug "Tự giải"). Trả về true nếu xong hết. */
  autoSolveOne: (onDone: (id: number, solved: boolean) => void) => void;
  snapshot: () => Promise<PieceSave[]>;
};

/** Cầu nối JS ↔ UI thread cho một lượt chơi. Không đặt vị trí mảnh vào React state. */
export function usePuzzleController(): PuzzleController {
  const values = useMemo(
    () => ({
      S: makeMutable<PuzzleState | null>(null),
      tick: makeMutable(0),
      preview: makeMutable(0),
      glow: makeMutable(0),
      celebrate: makeMutable(0),
    }),
    [],
  );
  const layout = useRef({ w: 0, h: 0, th: 0 });
  const { S, tick } = values;

  const install = useCallback(
    (state: PuzzleState) => {
      const { w, h, th } = layout.current;
      runOnUI((st: PuzzleState, width: number, height: number, trayH: number) => {
        'worklet';
        if (width > 0) applyLayout(st, width, height, trayH);
        S.set(st);
        tick.set(tick.value + 1);
      })(state, w, h, th);
    },
    [S, tick],
  );

  const setLayout = useCallback(
    (width: number, height: number, trayHeight: number) => {
      layout.current = { w: width, h: height, th: trayHeight };
      runOnUI((width: number, height: number, trayH: number) => {
        'worklet';
        const s = S.value;
        if (!s) return;
        applyLayout(s, width, height, trayH);
        tick.set(tick.value + 1);
      })(width, height, trayHeight);
    },
    [S, tick],
  );

  const setPaused = useCallback(
    (paused: boolean) => {
      runOnUI((p: boolean) => {
        'worklet';
        const s = S.value;
        if (!s) return;
        s.paused = p;
        if (p) cancelDrag(s);
        tick.set(tick.value + 1);
      })(paused);
    },
    [S, tick],
  );

  const setEdge = useCallback(
    (edgeOnly: boolean) => {
      runOnUI((e: boolean) => {
        'worklet';
        const s = S.value;
        if (!s) return;
        setEdgeOnly(s, e);
        tick.set(tick.value + 1);
      })(edgeOnly);
    },
    [S, tick],
  );

  const autoSolveOne = useCallback(
    (onDone: (id: number, solved: boolean) => void) => {
      runOnUI(() => {
        'worklet';
        const s = S.value;
        if (!s) return;
        for (let j = 0; j < s.trayOrder.length; j++) {
          const id = s.trayOrder[j];
          if (s.state[id] !== 2 && forceLock(s, id)) {
            tick.set(tick.value + 1);
            scheduleOnRN(onDone, id, isSolved(s));
            return;
          }
        }
        scheduleOnRN(onDone, -1, isSolved(s));
      })();
    },
    [S, tick],
  );

  const snapshot = useCallback(
    () =>
      new Promise<PieceSave[]>((resolve) => {
        runOnUI(() => {
          'worklet';
          const s = S.value;
          scheduleOnRN(resolve, s ? serializePieces(s) : []);
        })();
      }),
    [S],
  );

  return { ...values, install, setLayout, setPaused, setEdgeOnly: setEdge, autoSolveOne, snapshot };
}
