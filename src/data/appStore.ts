import { create } from 'zustand';

import { getServices } from '@/services';

import type { Progress, SavedRun, Settings } from './models';
import {
  defaultSettings,
  loadProgress,
  loadSavedRun,
  loadSettings,
  saveProgress,
  saveSavedRun,
  saveSettings,
} from './progressRepository';
import { defaultProgress } from './progressLogic';

type AppState = {
  ready: boolean;
  progress: Progress;
  settings: Settings;
  savedRun: SavedRun | null;
  /** Chủ đề vừa mở khoá — màn chủ đề chạy hoạt cảnh lật thẻ rồi xoá. */
  justUnlockedTheme: string | null;
  init: () => Promise<void>;
  updateProgress: (fn: (p: Progress) => Progress) => Progress;
  updateSettings: (patch: Partial<Settings>) => void;
  setSavedRun: (run: SavedRun | null) => void;
  setJustUnlockedTheme: (id: string | null) => void;
};

const onError = (e: unknown) => console.warn('[store] save failed', e);

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  progress: defaultProgress(),
  settings: defaultSettings(),
  savedRun: null,
  justUnlockedTheme: null,

  init: async () => {
    if (get().ready) return;
    const { store } = getServices();
    const [progress, settings, savedRun] = await Promise.all([
      loadProgress(store).catch(() => defaultProgress(new Date().toISOString())),
      loadSettings(store).catch(() => defaultSettings()),
      loadSavedRun(store).catch(() => null),
    ]);
    set({ ready: true, progress, settings, savedRun });
  },

  updateProgress: (fn) => {
    const next = fn(get().progress);
    set({ progress: next });
    saveProgress(getServices().store, next).catch(onError);
    return next;
  },

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    saveSettings(getServices().store, next).catch(onError);
  },

  setSavedRun: (run) => {
    set({ savedRun: run });
    saveSavedRun(getServices().store, run).catch(onError);
  },

  setJustUnlockedTheme: (id) => set({ justUnlockedTheme: id }),
}));
