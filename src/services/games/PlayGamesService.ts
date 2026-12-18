import type { PlayGamesNative } from '../../../modules/play-games';
import type { GamesService } from './GamesService';

/** GamesService thật, bọc module Kotlin modules/play-games (SPEC §9.2). */
export class PlayGamesService implements GamesService {
  readonly available = true;
  constructor(private readonly native: PlayGamesNative) {}

  isAuthenticated() {
    return this.native.isAuthenticated();
  }
  signIn() {
    return this.native.signIn();
  }
  submitScore(leaderboardId: string, score: number) {
    return this.native.submitScore(leaderboardId, score);
  }
  showLeaderboard(leaderboardId: string) {
    return this.native.showLeaderboard(leaderboardId);
  }
  unlockAchievement(id: string) {
    return this.native.unlockAchievement(id);
  }
  incrementAchievement(id: string, steps: number) {
    return this.native.incrementAchievement(id, steps);
  }
  showAchievements() {
    return this.native.showAchievements();
  }
  loadSnapshot(name: string) {
    return this.native.loadSnapshot(name);
  }
  saveSnapshot(name: string, json: string) {
    return this.native.saveSnapshot(name, json);
  }
}
