import type { GamesService } from './GamesService';

/** Dùng khi chưa cấu hình Play Games (bản dev) hoặc trong test. */
export class NoopGamesService implements GamesService {
  readonly available = false;
  async isAuthenticated(): Promise<boolean> {
    return false;
  }
  async signIn(): Promise<boolean> {
    return false;
  }
  async submitScore(): Promise<void> {}
  async showLeaderboard(): Promise<void> {}
  async unlockAchievement(): Promise<void> {}
  async incrementAchievement(): Promise<void> {}
  async showAchievements(): Promise<void> {}
  async loadSnapshot(): Promise<string | null> {
    return null;
  }
  async saveSnapshot(): Promise<void> {}
}
