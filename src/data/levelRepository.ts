import levelsJson from '../../assets/config/levels.json';
import themesJson from '../../assets/config/themes.json';

import type { Language } from '@/core/i18n/language';

import { coverImages, levelImages } from './imageRegistry';
import type {
  LevelConfig,
  LevelsFile,
  PuzzleConfig,
  ThemeConfig,
  ThemeId,
  ThemesFile,
} from './models';

const levelsFile = levelsJson as LevelsFile;
const themesFile = themesJson as ThemesFile;

export const LEVELS: readonly LevelConfig[] = levelsFile.levels;
export const THEMES: readonly ThemeConfig[] = [...themesFile.themes].sort(
  (a, b) => a.order - b.order,
);
export const LEVELS_PER_THEME = 5;

export function getLevel(id: number): LevelConfig | undefined {
  return LEVELS.find((l) => l.id === id);
}

export function getTheme(id: string): ThemeConfig | undefined {
  return THEMES.find((t) => t.id === id);
}

export function levelsOfTheme(themeId: ThemeId): LevelConfig[] {
  return LEVELS.filter((l) => l.themeId === themeId).sort(
    (a, b) => a.indexInTheme - b.indexInTheme,
  );
}

export function levelImage(level: LevelConfig): number {
  return levelImages[level.image];
}

export function themeCover(theme: ThemeConfig): number {
  return coverImages[theme.cover];
}

export function levelToPuzzle(level: LevelConfig, lang: Language): PuzzleConfig {
  const theme = getTheme(level.themeId)!;
  return {
    kind: 'level',
    key: String(level.id),
    title: level.title[lang],
    subtitle: `${theme.name[lang]} · ${level.indexInTheme}/${LEVELS_PER_THEME}`,
    cols: level.cols,
    rows: level.rows,
    seed: level.seed,
    rotation: level.rotation,
    timeLimitSec: level.timeLimitSec,
    previewLimit: level.previewLimit,
    ghostOpacity: level.ghostOpacity,
    winEffect: theme.winEffect,
    accentColor: theme.accentColor,
    image: levelImage(level),
    allowTimeBonus: true,
    level: {
      id: level.id,
      themeId: level.themeId,
      themeOrder: theme.order,
      indexInTheme: level.indexInTheme,
    },
    musicTrack: level.themeId,
  };
}
