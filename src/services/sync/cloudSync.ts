import { ACHIEVEMENTS, type AchievementKey } from '@/data/achievements';
import { useAppStore } from '@/data/appStore';
import { mergeProgress, normalizeProgress } from '@/data/progressLogic';

import { getServices } from '..';
import { reportAchievements } from '../games/reporting';

/** Tên snapshot Saved Games (SPEC §8.4). */
export const SNAPSHOT_NAME = 'progress';
const DEBOUNCE_MS = 4000;
/** SPEC §8.4: tối đa 1 lần mỗi 60 giây. */
export const MIN_INTERVAL_MS = 60_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let lastSyncAt = 0;

/**
 * Đồng bộ tiến độ với Saved Games: tải snapshot → gộp (mergeProgress, giao hoán) → ghi cả hai phía.
 * Không đăng nhập / lỗi mạng → bỏ qua lặng lẽ, lần sau thử lại.
 */
export async function syncNow(): Promise<void> {
  if (running) return running;
  running = (async () => {
    const { games } = getServices();
    try {
      if (!games.available || !(await games.isAuthenticated())) return;
      lastSyncAt = Date.now();
      const raw = await games.loadSnapshot(SNAPSHOT_NAME);
      const remote = raw ? normalizeProgress(JSON.parse(raw)) : null;
      const store = useAppStore.getState();
      const merged = remote
        ? store.updateProgress((p) => mergeProgress(p, remote))
        : store.progress;
      await games.saveSnapshot(SNAPSHOT_NAME, JSON.stringify(merged));
      // Thành tích đạt offline hoặc trên máy khác: gửi lại (unlock là idempotent).
      const keys = ACHIEVEMENTS.filter((k: AchievementKey) => merged.achievements[k]);
      await reportAchievements(keys);
    } catch (e) {
      console.warn('[sync] failed', e);
    } finally {
      running = null;
    }
  })();
  return running;
}

/**
 * Gom nhiều sự kiện liên tiếp thành một lần đồng bộ, cách lần trước ít nhất 60 giây.
 * `background`: app sắp vào nền → không debounce (JS có thể bị dừng ngay sau đó).
 */
export function requestCloudSync(reason: 'win' | 'foreground' | 'background'): void {
  if (timer) clearTimeout(timer);
  const wait = Math.max(
    reason === 'background' ? 0 : DEBOUNCE_MS,
    lastSyncAt + MIN_INTERVAL_MS - Date.now(),
  );
  if (reason === 'background' && wait > 0) return;
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, wait);
}
