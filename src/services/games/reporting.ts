import type { AchievementKey } from '@/data/achievements';

import { getServices } from '..';
import { ACHIEVEMENT_IDS, LEADERBOARD_IDS } from './gamesIds';

/** Mọi lời gọi Play Games đều không được chặn hay làm hỏng việc chơi (SPEC §9). */
async function signedIn(): Promise<boolean> {
  const { games } = getServices();
  if (!games.available) return false;
  try {
    return await games.isAuthenticated();
  } catch {
    return false;
  }
}

/** Mở khoá thành tích; trả về các key đã gửi được. Key chưa gửi sẽ được gửi lại ở lần đồng bộ sau. */
export async function reportAchievements(keys: AchievementKey[]): Promise<AchievementKey[]> {
  if (!keys.length || !(await signedIn())) return [];
  const sent: AchievementKey[] = [];
  for (const k of keys) {
    const id = ACHIEVEMENT_IDS[k];
    if (!id) continue;
    try {
      await getServices().games.unlockAchievement(id);
      sent.push(k);
    } catch (e) {
      console.warn('[games] unlock failed', k, e);
    }
  }
  return sent;
}

/** Điểm daily = thời gian (ms), số nhỏ xếp trên (cấu hình BXH dạng thời gian). */
export async function submitDailyScore(timeMs: number): Promise<boolean> {
  if (!LEADERBOARD_IDS.daily || !(await signedIn())) return false;
  try {
    await getServices().games.submitScore(LEADERBOARD_IDS.daily, Math.round(timeMs));
    return true;
  } catch {
    return false;
  }
}

export async function submitStreak(days: number): Promise<void> {
  if (!LEADERBOARD_IDS.streak || days <= 0 || !(await signedIn())) return;
  try {
    await getServices().games.submitScore(LEADERBOARD_IDS.streak, days);
  } catch {
    // bỏ qua
  }
}
