/** Câu chuyện hành trình: tên chương của mỗi chủ đề, vật phẩm và lời dẫn của mỗi màn (D-024). */
import storyJson from '../../assets/config/story.json';

import type { Language } from '@/core/i18n/language';

import type { LevelProgress, LocalizedText, ThemeId } from './models';

export type LevelStory = { item: LocalizedText; story: LocalizedText };
export type StoryFile = {
  schemaVersion: 1;
  chapters: Record<ThemeId, LocalizedText>;
  levels: Record<string, LevelStory>;
  /** Cốt truyện "Cuốn sổ của ông" (D-035). */
  prologue: LocalizedText[];
  letters: Partial<Record<ThemeId, LocalizedText>>;
  epilogue: LocalizedText;
  /** Ngôi nhà của ông: mỗi chủ đề là một phòng, xếp theo tầng (D-036). */
  rooms: Record<ThemeId, LocalizedText>;
  house: { floor: HouseFloor; rooms: ThemeId[] }[];
};

export type HouseFloor = 'rooftop' | 'floor2' | 'floor1' | 'garden';

/** Khoá của lá thư cuối chương; chương cuối dùng phần kết. */
export const EPILOGUE_KEY = 'epilogue';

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

export function prologuePages(lang: Language): string[] {
  return storyFile.prologue.map((p) => p[lang]);
}

/** Lời của lá thư (hoặc phần kết khi key là EPILOGUE_KEY). */
export function letterText(key: string, lang: Language): string {
  if (key === EPILOGUE_KEY) return storyFile.epilogue[lang];
  return storyFile.letters[key as ThemeId]?.[lang] ?? '';
}

/** Chương có thư riêng thì key là id chương, chương không có thư (chương cuối) dùng phần kết. */
export function letterKeyOf(themeId: ThemeId): string {
  return storyFile.letters[themeId] ? themeId : EPILOGUE_KEY;
}

/** Thư chưa đọc vừa mở được: chương đã ghép đủ mọi màn mà key chưa nằm trong danh sách đã đọc. */
export function unreadLetter(
  themeId: ThemeId,
  levelIds: readonly number[],
  levels: Record<string, LevelProgress | undefined>,
  read: readonly string[] | undefined,
): string | null {
  if (levelIds.length === 0 || !levelIds.every((id) => levels[String(id)]?.completed)) return null;
  const key = letterKeyOf(themeId);
  return read?.includes(key) ? null : key;
}

export function roomName(themeId: ThemeId, lang: Language): string {
  return storyFile.rooms[themeId]?.[lang] ?? '';
}

/** Các hàng của bản đồ ngôi nhà, từ sân thượng xuống vườn. */
export function houseRows(): readonly { floor: HouseFloor; rooms: ThemeId[] }[] {
  return storyFile.house;
}
