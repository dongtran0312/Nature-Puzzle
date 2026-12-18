/**
 * Google Play Games Services v2 (SPEC §9.2). Bản thật PlayGamesService bọc modules/play-games
 * (giai đoạn 6). Không đăng nhập được thì game vẫn chạy bình thường.
 */
export interface GamesService {
  /** false nếu thiết bị/bản build không có Play Games (vd. bản dev chưa cấu hình). */
  readonly available: boolean;
  isAuthenticated(): Promise<boolean>;
  signIn(): Promise<boolean>;
  submitScore(leaderboardId: string, score: number): Promise<void>;
  showLeaderboard(leaderboardId: string): Promise<void>;
  unlockAchievement(achievementId: string): Promise<void>;
  incrementAchievement(achievementId: string, steps: number): Promise<void>;
  showAchievements(): Promise<void>;
  /** Trả về null nếu chưa có snapshot. */
  loadSnapshot(name: string): Promise<string | null>;
  saveSnapshot(name: string, json: string): Promise<void>;
}
