import { useImage } from '@shopify/react-native-skia';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { withSequence, withTiming } from 'react-native-reanimated';

import { evaluateAchievements, markAchievements } from '@/data/achievements';
import { useAppStore } from '@/data/appStore';
import type { PuzzleConfig, SavedRun } from '@/data/models';
import {
  addStats,
  countWinForAds,
  markDailySubmitted,
  recordDailyResult,
  recordLevelStart,
  recordLevelWin,
} from '@/data/progressLogic';
import type { DropEvent } from '@/game/PuzzleCanvas';
import { generatePuzzle, type PuzzleShape } from '@/game/pieceGenerator';
import { createPuzzleState, DROP_LOCK } from '@/game/puzzleState';
import { renderPieceAtlas, type PieceAtlas } from '@/game/renderPieces';
import { initialLayout } from '@/game/shuffle';
import {
  addBonus,
  createTimer,
  elapsedMs,
  isTimeUp,
  pauseTimer,
  remainingMs,
  startTimer,
  type TimerState,
} from '@/game/timer';
import { usePuzzleController } from '@/game/usePuzzleController';
import { getServices } from '@/services';
import { reportAchievements, submitDailyScore, submitStreak } from '@/services/games/reporting';
import { requestCloudSync } from '@/services/sync/cloudSync';

export type Phase = 'loading' | 'resume' | 'playing' | 'paused' | 'celebrating' | 'won' | 'timeup';

export type WinResult = {
  timeMs: number;
  bestMs: number | null;
  newBest: boolean;
  firstWin: boolean;
  submitted: boolean;
};

const CELEBRATE_MS = 1500;
const BONUS_SEC = 30;

type RunMeta = {
  bonusSec: number;
  bonusUsed: boolean;
  previewsUsed: number;
  previewBonus: number;
  placed: number;
  previewsThisRun: number;
};

const freshMeta = (): RunMeta => ({
  bonusSec: 0,
  bonusUsed: false,
  previewsUsed: 0,
  previewBonus: 0,
  placed: 0,
  previewsThisRun: 0,
});

/** Điều phối một lượt chơi (màn thường hoặc daily). Vị trí mảnh nằm ở UI thread, không ở đây. */
export function useGameSession(config: PuzzleConfig) {
  const controller = usePuzzleController();
  const source = useImage(config.image);
  const [prepared, setPrepared] = useState<{ shape: PuzzleShape; atlas: PieceAtlas } | null>(null);
  const [phase, setPhaseState] = useState<Phase>('loading');
  const [clockMs, setClockMs] = useState(0);
  const [placed, setPlaced] = useState(0);
  const [previewsUsed, setPreviewsUsed] = useState(0);
  const [previewBonus, setPreviewBonus] = useState(0);
  const [bonusUsed, setBonusUsed] = useState(false);
  const [edgeOnly, setEdgeOnlyState] = useState(false);
  const [result, setResult] = useState<WinResult | null>(null);

  const timer = useRef<TimerState>(createTimer(config.timeLimitSec));
  const meta = useRef<RunMeta>(freshMeta());
  const phaseRef = useRef<Phase>('loading');
  const lastSecond = useRef(-1);
  const savedRunAtLoad = useRef<SavedRun | null>(null);
  const prepRef = useRef<{ shape: PuzzleShape; atlas: PieceAtlas } | null>(null);
  /** Giữ phaseRef đồng bộ ngay (callback UI thread / timer đọc nó trước khi React render lại). */
  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);

  const { audio } = getServices();
  const total = config.cols * config.rows;
  const timed = config.timeLimitSec > 0;

  const updateClock = useCallback(() => {
    const now = Date.now();
    const ms = timed ? remainingMs(timer.current, now) : elapsedMs(timer.current, now);
    const sec = Math.ceil(ms / 1000);
    if (sec !== lastSecond.current) {
      lastSecond.current = sec;
      setClockMs(ms);
      if (timed && sec <= 10 && sec > 0 && phaseRef.current === 'playing') audio.playSfx('tick');
    }
  }, [audio, timed]);

  const start = useCallback(
    (saved: SavedRun | null) => {
      const prep = prepRef.current;
      if (!prep) return;
      const { shape } = prep;
      const layout = initialLayout(shape.pieces.length, config.seed, config.rotation);
      const state = createPuzzleState(shape, {
        rotation: config.rotation,
        ...layout,
        saved: saved?.pieces,
      });
      controller.install(state);
      controller.preview.set(0);
      controller.glow.set(0);
      controller.celebrate.set(0);
      meta.current = saved
        ? {
            bonusSec: saved.bonusSec,
            bonusUsed: saved.bonusUsed,
            previewsUsed: saved.previewsUsed,
            previewBonus: saved.previewBonus,
            placed: 0,
            previewsThisRun: 0,
          }
        : freshMeta();
      let t = createTimer(config.timeLimitSec, saved?.elapsedMs ?? 0);
      if (meta.current.bonusSec) t = addBonus(t, meta.current.bonusSec);
      timer.current = startTimer(t, Date.now());
      lastSecond.current = -1;
      setPlaced(state.locked);
      setPreviewsUsed(meta.current.previewsUsed);
      setPreviewBonus(meta.current.previewBonus);
      setBonusUsed(meta.current.bonusUsed);
      setEdgeOnlyState(false);
      setResult(null);
      const store = useAppStore.getState();
      if (store.savedRun) store.setSavedRun(null);
      if (!saved && config.level) {
        const now = new Date().toISOString();
        store.updateProgress((p) => recordLevelStart(p, config.level!.id, now));
      }
      setPhase('playing');
      updateClock();
    },
    [config, controller, updateClock, setPhase],
  );

  // ---- Sau khi cắt mảnh: hỏi tiếp tục nếu có lượt dở của đúng màn này ----
  const onPrepared = useEffectEvent(() => {
    if (phaseRef.current !== 'loading') return;
    const run = useAppStore.getState().savedRun;
    if (run && run.kind === config.kind && run.key === config.key && run.pieces.length === total) {
      savedRunAtLoad.current = run;
      setPhase('resume');
    } else {
      start(null);
    }
  });

  // ---- Cắt mảnh khi ảnh sẵn sàng (render sẵn trước khi cho tương tác) ----
  useEffect(() => {
    if (!source) return;
    let atlas: PieceAtlas | null = null;
    const handle = setTimeout(() => {
      const shape = generatePuzzle({
        cols: config.cols,
        rows: config.rows,
        width: source.width(),
        height: source.height(),
        seed: config.seed,
      });
      atlas = renderPieceAtlas(source, shape);
      prepRef.current = { shape, atlas };
      setPrepared(prepRef.current);
      onPrepared();
    }, 16);
    return () => {
      clearTimeout(handle);
      // Giải phóng texture của màn cũ (SPEC §11) sau khi UI thread chắc chắn đã thôi vẽ.
      const old = atlas;
      if (old) setTimeout(() => old.dispose(), 1000);
    };
  }, [source, config.cols, config.rows, config.seed]);

  useEffect(() => {
    audio.playMusic(config.musicTrack);
  }, [audio, config.musicTrack]);

  const saveRun = useCallback(async () => {
    if (!prepRef.current) return;
    const pieces = await controller.snapshot();
    if (!pieces.length) return;
    const m = meta.current;
    useAppStore.getState().setSavedRun({
      schemaVersion: 1,
      kind: config.kind,
      key: config.key,
      savedAt: new Date().toISOString(),
      elapsedMs: elapsedMs(timer.current, Date.now()),
      bonusSec: m.bonusSec,
      bonusUsed: m.bonusUsed,
      previewsUsed: m.previewsUsed,
      previewBonus: m.previewBonus,
      pieces,
    });
  }, [controller, config.kind, config.key]);

  const flushStats = useCallback(() => {
    const m = meta.current;
    if (!m.placed && !m.previewsThisRun) return;
    const now = new Date().toISOString();
    const delta = { piecesPlaced: m.placed, previewsUsed: m.previewsThisRun };
    m.placed = 0;
    m.previewsThisRun = 0;
    useAppStore.getState().updateProgress((p) => addStats(p, delta, now));
  }, []);

  const pause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    timer.current = pauseTimer(timer.current, Date.now());
    controller.setPaused(true);
    controller.preview.set(0);
    setPhase('paused');
    flushStats();
    void saveRun();
  }, [controller, saveRun, flushStats, setPhase]);

  const resume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    timer.current = startTimer(timer.current, Date.now());
    controller.setPaused(false);
    setPhase('playing');
  }, [controller, setPhase]);

  // ---- App vào nền → tự tạm dừng + lưu (SPEC §3.4) ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        pause();
        audio.onAppBackground();
      } else if (state === 'active') {
        audio.onAppForeground();
      }
    });
    return () => sub.remove();
  }, [pause, audio]);

  // Rời màn khi đang chơi → lưu lượt dở.
  useEffect(
    () => () => {
      if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
        flushStats();
        void saveRun();
      }
    },
    [saveRun, flushStats],
  );

  // ---- Thắng ----
  const win = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    const now = Date.now();
    timer.current = pauseTimer(timer.current, now);
    const timeMs = elapsedMs(timer.current, now);
    controller.setPaused(true);
    setPhase('celebrating');
    audio.playSfx('win');
    audio.haptic('success');
    controller.glow.set(
      withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 1200 })),
    );
    controller.celebrate.set(0);
    controller.celebrate.set(withTiming(1, { duration: CELEBRATE_MS }));

    const store = useAppStore.getState();
    const iso = new Date(now).toISOString();
    const m = meta.current;
    let res: WinResult;
    if (config.level) {
      const lv = config.level;
      let newKeys: ReturnType<typeof evaluateAchievements> = [];
      let info = { firstWin: false, newBest: false };
      let bestMs: number | null = timeMs;
      store.updateProgress((p0) => {
        const r = recordLevelWin(p0, lv.id, timeMs, config.rotation, iso);
        info = r.info;
        let p = addStats(
          r.progress,
          { piecesPlaced: m.placed, previewsUsed: m.previewsThisRun, totalPlayMs: timeMs },
          iso,
        );
        p = countWinForAds(p);
        newKeys = evaluateAchievements(p, {
          kind: 'levelWin',
          themeOrder: lv.themeOrder,
          timeLimitSec: config.timeLimitSec,
          elapsedMs: timeMs,
          previewsUsed: m.previewsUsed,
        });
        p = markAchievements(p, newKeys);
        bestMs = p.levels[String(lv.id)].bestTimeMs;
        return p;
      });
      void reportAchievements(newKeys);
      res = { timeMs, bestMs, newBest: info.newBest, firstWin: info.firstWin, submitted: false };
    } else {
      const d = config.daily!;
      let first = false;
      let streak = 0;
      let newKeys: ReturnType<typeof evaluateAchievements> = [];
      store.updateProgress((p0) => {
        const r = recordDailyResult(p0, d.date, timeMs, iso);
        first = r.firstCompletion;
        let p = addStats(
          r.progress,
          { piecesPlaced: m.placed, previewsUsed: m.previewsThisRun, totalPlayMs: timeMs },
          iso,
        );
        newKeys = evaluateAchievements(p, { kind: 'sync' });
        p = markAchievements(p, newKeys);
        streak = p.dailyStreak.current;
        return p;
      });
      void reportAchievements(newKeys);
      res = { timeMs, bestMs: null, newBest: false, firstWin: first, submitted: false };
      if (first && d.submitScore) {
        void submitDailyScore(timeMs).then((ok) => {
          if (ok) {
            useAppStore.getState().updateProgress((p) => markDailySubmitted(p, d.date));
            setResult((r) => (r ? { ...r, submitted: true } : r));
          }
        });
        void submitStreak(streak);
      }
    }
    m.placed = 0;
    m.previewsThisRun = 0;
    store.setSavedRun(null);
    requestCloudSync('win');
    setResult(res);
    setTimeout(() => setPhase('won'), CELEBRATE_MS);
  }, [audio, config, controller, setPhase]);

  // ---- Hết giờ ----
  const onTimeUp = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    timer.current = pauseTimer(timer.current, Date.now());
    controller.setPaused(true);
    controller.preview.set(0);
    setClockMs(0);
    setPhase('timeup');
    audio.playSfx('lose');
    audio.haptic('warning');
    flushStats();
    if (config.daily) {
      const iso = new Date().toISOString();
      useAppStore
        .getState()
        .updateProgress((p) => recordDailyResult(p, config.daily!.date, null, iso).progress);
    }
    useAppStore.getState().setSavedRun(null);
  }, [audio, controller, config.daily, flushStats, setPhase]);

  // ---- Đồng hồ: chỉ cập nhật React state khi đổi giây ----
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      updateClock();
      if (isTimeUp(timer.current, Date.now())) onTimeUp();
    }, 200);
    return () => clearInterval(id);
  }, [phase, updateClock, onTimeUp]);

  const canBonus = config.allowTimeBonus && !bonusUsed;

  const takeTimeBonus = useCallback(async () => {
    if (!config.allowTimeBonus || meta.current.bonusUsed) return;
    const ok = await getServices().ads.showRewarded('extraTime');
    if (!ok) return;
    meta.current.bonusUsed = true;
    meta.current.bonusSec += BONUS_SEC;
    setBonusUsed(true);
    timer.current = startTimer(addBonus(timer.current, BONUS_SEC), Date.now());
    controller.setPaused(false);
    lastSecond.current = -1;
    setPhase('playing');
  }, [config.allowTimeBonus, controller, setPhase]);

  // ---- Sự kiện từ Canvas ----
  const onPick = useCallback(() => audio.playSfx('pickup'), [audio]);
  const onRotate = useCallback(() => audio.playSfx('rotate'), [audio]);
  const onDrop = useCallback(
    (e: DropEvent) => {
      if (e.result === DROP_LOCK) {
        audio.playSfx('snap');
        audio.haptic('light');
        meta.current.placed++;
        setPlaced(e.locked);
        if (e.locked >= e.total) win();
      } else {
        audio.playSfx('drop');
      }
    },
    [audio, win],
  );

  // ---- Xem ảnh mẫu (SPEC §3.3.5) ----
  const previewLimit = config.previewLimit;
  const previewsLeft =
    previewLimit < 0 ? Infinity : Math.max(0, previewLimit + previewBonus - previewsUsed);

  const previewIn = useCallback(() => {
    if (phaseRef.current !== 'playing') return false;
    if (previewsLeft <= 0) return false;
    meta.current.previewsUsed++;
    meta.current.previewsThisRun++;
    setPreviewsUsed(meta.current.previewsUsed);
    controller.preview.set(withTiming(1, { duration: 120 }));
    audio.playSfx('preview');
    return true;
  }, [previewsLeft, controller, audio]);

  const previewOut = useCallback(() => {
    controller.preview.set(withTiming(0, { duration: 160 }));
  }, [controller]);

  const takePreviewBonus = useCallback(async () => {
    const ok = await getServices().ads.showRewarded('extraPreview');
    if (!ok) return;
    meta.current.previewBonus++;
    setPreviewBonus(meta.current.previewBonus);
  }, []);

  const toggleEdgeOnly = useCallback(() => {
    setEdgeOnlyState((v) => {
      controller.setEdgeOnly(!v);
      return !v;
    });
  }, [controller]);

  // ---- Debug "Tự giải" (SPEC §12 E2E) ----
  const autoSolve = useCallback(() => {
    const stepOne = () => {
      if (phaseRef.current !== 'playing') return;
      controller.autoSolveOne((id, solved) => {
        if (id >= 0) {
          meta.current.placed++;
          setPlaced((n) => n + 1);
          audio.playSfx('snap');
        }
        if (solved) win();
        else if (id >= 0) setTimeout(stepOne, 70);
      });
    };
    stepOne();
  }, [controller, audio, win]);

  const restart = useCallback(() => {
    flushStats();
    start(null);
  }, [start, flushStats]);

  const resumeSaved = useCallback(() => start(savedRunAtLoad.current), [start]);

  return useMemo(
    () => ({
      controller,
      source,
      prepared,
      phase,
      clockMs,
      timed,
      placed,
      total,
      previewsLeft,
      previewLimit,
      edgeOnly,
      result,
      canBonus,
      pause,
      resume,
      restart,
      resumeSaved,
      takeTimeBonus,
      takePreviewBonus,
      previewIn,
      previewOut,
      toggleEdgeOnly,
      autoSolve,
      onPick,
      onDrop,
      onRotate,
    }),
    [
      controller,
      source,
      prepared,
      phase,
      clockMs,
      timed,
      placed,
      total,
      previewsLeft,
      previewLimit,
      edgeOnly,
      result,
      canBonus,
      pause,
      resume,
      restart,
      resumeSaved,
      takeTimeBonus,
      takePreviewBonus,
      previewIn,
      previewOut,
      toggleEdgeOnly,
      autoSolve,
      onPick,
      onDrop,
      onRotate,
    ],
  );
}

export type GameSession = ReturnType<typeof useGameSession>;
