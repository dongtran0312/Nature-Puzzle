import type { JsonStore } from '@/services/storage/jsonStore';

import type { Progress, SavedRun, Settings } from './models';
import { defaultProgress, normalizeProgress } from './progressLogic';

export const PROGRESS_FILE = 'progress.json';
export const SETTINGS_FILE = 'settings.json';
export const SAVED_RUN_FILE = 'saved_run.json';

export function defaultSettings(): Settings {
  return { schemaVersion: 1, musicVolume: 0.6, sfxVolume: 0.8, haptics: true, language: null };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Đọc tiến trình; nếu mọi bản đều hỏng thì cất file hỏng sang tên khác rồi dùng mặc định. */
export async function loadProgress(store: JsonStore): Promise<Progress> {
  const raw = await store.read<unknown>(
    PROGRESS_FILE,
    (v): v is unknown => normalizeProgress(v) !== null,
  );
  const p = normalizeProgress(raw);
  if (p) return p;
  if (store.exists(PROGRESS_FILE)) await store.preserve(PROGRESS_FILE, `corrupt-${Date.now()}`);
  return defaultProgress(new Date().toISOString());
}

export function saveProgress(store: JsonStore, p: Progress): Promise<void> {
  return store.write(PROGRESS_FILE, p);
}

export async function loadSettings(store: JsonStore): Promise<Settings> {
  const raw = await store.read<Settings>(
    SETTINGS_FILE,
    (v): v is Settings => isObject(v) && v.schemaVersion === 1,
  );
  return { ...defaultSettings(), ...(raw ?? {}) };
}

export function saveSettings(store: JsonStore, s: Settings): Promise<void> {
  return store.write(SETTINGS_FILE, s);
}

type RunFile = { schemaVersion: 1; run: SavedRun | null };

/** Lượt dở: mỗi lúc chỉ một (SPEC §8.3). Xoá = ghi `run: null` (không xoá file để .bak không hồi sinh lượt cũ). */
export async function loadSavedRun(store: JsonStore): Promise<SavedRun | null> {
  const f = await store.read<RunFile>(
    SAVED_RUN_FILE,
    (v): v is RunFile => isObject(v) && v.schemaVersion === 1,
  );
  return f?.run ?? null;
}

export function saveSavedRun(store: JsonStore, run: SavedRun | null): Promise<void> {
  return store.write(SAVED_RUN_FILE, { schemaVersion: 1, run } satisfies RunFile);
}
