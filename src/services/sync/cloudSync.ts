import { ACHIEVEMENTS, type AchievementKey } from '@/data/achievements';
import { useAppStore } from '@/data/appStore';
import { mergeProgress, normalizeProgress } from '@/data/progressLogic';

import { getServices } from '..';
import { reportAchievements } from '../games/reporting';

/** Tên snapshot Saved Games (SPEC §9.2). */
export const SNAPSHOT_NAME = 'nature_puzzle_progress';
const DEBOUNCE_MS = 4000;

let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;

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

/** Gom nhiều sự kiện liên tiếp thành một lần đồng bộ. */
export function requestCloudSync(_reason: string): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, DEBOUNCE_MS);
}
