/** Câu chuyện hành trình: tên chương của mỗi chủ đề, vật phẩm và lời dẫn của mỗi màn (D-024). */
import storyJson from '../../assets/config/story.json';

import type { Language } from '@/core/i18n/language';

import type { LevelProgress, LocalizedText, ThemeId } from './models';

export type LevelStory = { item: LocalizedText; story: LocalizedText };
export type StoryFile = {
  schemaVersion: 1;
  chapters: Record<ThemeId, LocalizedText>;
  levels: Record<string, LevelStory>;
};

const storyFile = storyJson as StoryFile;

export function chapterTitle(themeId: ThemeId, lang: Language): string {
  return storyFile.chapters[themeId]?.[lang] ?? '';
}

export function levelStory(levelId: number): LevelStory | undefined {
  return storyFile.levels[String(levelId)];
}

export function itemName(levelId: number, lang: Language): string {
  return levelStory(levelId)?.item[lang] ?? '';
}

/** Số vật phẩm đã nhặt = số màn đã thắng. */
export function collectedCount(levels: Record<string, LevelProgress | undefined>): number {
  return Object.keys(storyFile.levels).filter((id) => !!levels[id]?.completed).length;
}

export const TOTAL_ITEMS = Object.keys(storyFile.levels).length;
