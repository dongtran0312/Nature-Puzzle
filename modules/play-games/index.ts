import { requireOptionalNativeModule } from 'expo';

/** API native của modules/play-games (Kotlin). null khi bản build không có module. */
export type PlayGamesNative = {
  isAuthenticated(): Promise<boolean>;
  signIn(): Promise<boolean>;
  submitScore(leaderboardId: string, score: number): Promise<void>;
  showLeaderboard(leaderboardId: string): Promise<void>;
  unlockAchievement(id: string): Promise<void>;
  incrementAchievement(id: string, steps: number): Promise<void>;
  showAchievements(): Promise<void>;
  loadSnapshot(name: string): Promise<string | null>;
  saveSnapshot(name: string, json: string): Promise<void>;
};

export const PlayGamesModule = requireOptionalNativeModule<PlayGamesNative>('PlayGames');
