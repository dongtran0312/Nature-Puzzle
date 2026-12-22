/** Kiểu dữ liệu cấu hình & lưu trữ (SPEC §8). Mọi file JSON có schemaVersion. */
import type { Language } from '@/core/i18n/language';

export type LocalizedText = Record<Language, string>;

export type ThemeId =
  | 'forest'
  | 'river'
  | 'mountain'
  | 'sea'
  | 'waterfall'
  | 'flowers'
  | 'desert'
  | 'snow'
  | 'cave'
  | 'aurora';

export type WinEffect =
  'leaves' | 'water' | 'mist' | 'bubbles' | 'petals' | 'sand' | 'snow' | 'fireflies' | 'stars';

export type ThemeConfig = {
  id: ThemeId;
  order: number;
  name: LocalizedText;
  cover: string;
  music: string;
  winEffect: WinEffect;
  accentColor: string;
  source: 'bundled' | 'remote';
};

export type ThemesFile = { schemaVersion: 1; themes: ThemeConfig[] };

export type LevelConfig = {
  id: number;
  themeId: ThemeId;
  indexInTheme: number;
  image: string;
  title: LocalizedText;
  cols: number;
  rows: number;
  seed: number;
  rotation: boolean;
  /** 0 = không giới hạn. */
  timeLimitSec: number;
  /** -1 = không giới hạn. */
  previewLimit: number;
  ghostOpacity: number;
};

export type LevelsFile = { schemaVersion: 1; levels: LevelConfig[] };

/** Cấu hình một lượt chơi — dùng chung cho 50 màn và daily (SPEC §6). */
export type PuzzleConfig = {
  kind: 'level' | 'daily';
  /** levelId dạng chuỗi, hoặc ngày daily `YYYY-MM-DD`. */
  key: string;
  title: string;
  subtitle: string;
  cols: number;
  rows: number;
  seed: number;
  rotation: boolean;
  timeLimitSec: number;
  previewLimit: number;
  ghostOpacity: number;
  winEffect: WinEffect;
  accentColor: string;
  /** Ảnh: module (require) đóng gói sẵn hoặc URI file (daily đã tải). */
  image: number | string;
  /** Thưởng +30s bằng quảng cáo (không áp dụng cho daily). */
  allowTimeBonus: boolean;
  /** Chỉ có ở daily. */
  daily?: { date: string; offline: boolean; submitScore: boolean };
  /** Chỉ có ở màn thường. */
  level?: { id: number; themeId: ThemeId; themeOrder: number; indexInTheme: number };
  musicTrack: ThemeId | 'menu';
};

export type LevelProgress = {
  completed: boolean;
  bestTimeMs: number | null;
  plays: number;
  firstCompletedAt: string | null;
};

export type DailyResult = { completed: boolean; timeMs: number | null; submitted: boolean };

export type Progress = {
  schemaVersion: 1;
  updatedAt: string;
  levels: Record<string, LevelProgress>;
  daily: Record<string, DailyResult>;
  dailyStreak: { current: number; best: number; lastDate: string | null };
  stats: {
    piecesPlaced: number;
    totalPlayMs: number;
    previewsUsed: number;
    rotatedLevelsWon: number;
  };
  entitlements: { removeAds: boolean };
  adState: { winsSinceInterstitial: number; lastInterstitialAt: string | null };
  /** Thành tích đã mở khoá (để không gửi lại). */
  achievements: Record<string, boolean>;
};

export type PieceSave = {
  /** 0 khay, 1 nổi trên bảng, 2 đã khoá. */
  state: 0 | 1 | 2;
  x: number;
  y: number;
  turns: number;
};

export type SavedRun = {
  schemaVersion: 1;
  kind: 'level' | 'daily';
  key: string;
  savedAt: string;
  elapsedMs: number;
  bonusSec: number;
  bonusUsed: boolean;
  previewsUsed: number;
  previewBonus: number;
  pieces: PieceSave[];
};

export type Settings = {
  schemaVersion: 1;
  musicVolume: number;
  sfxVolume: number;
  haptics: boolean;
  language: Language | null;
  /** Đã xem phần mở đầu cốt truyện (D-035). */
  storyIntroSeen?: boolean;
  /** Các lá thư của ông đã đọc: id chương hoặc 'epilogue' (D-035). */
  lettersRead?: string[];
  /** Các màn đã treo tranh lên tường trong ngôi nhà của ông (D-037). Chưa có thì coi mọi màn đã thắng là đã treo. */
  hung?: number[];
};

export type DailyEntry = {
  date: string;
  imageUrl: string;
  sha256: string;
  title: LocalizedText;
  cols?: number;
  rows?: number;
  rotation?: boolean;
  timeLimitSec?: number;
  previewLimit?: number;
};

export type DailyManifest = { schemaVersion: 1; entries: DailyEntry[] };
