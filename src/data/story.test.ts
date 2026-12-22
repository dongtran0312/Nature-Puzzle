import levelsJson from '../../assets/config/levels.json';
import themesJson from '../../assets/config/themes.json';

import {
  chapterTitle,
  collectedCount,
  EPILOGUE_KEY,
  itemName,
  letterKeyOf,
  houseRows,
  letterText,
  levelStory,
  prologuePages,
  roomName,
  TOTAL_ITEMS,
  unreadLetter,
} from './story';
import type { LevelProgress, ThemeId } from './models';

const done: LevelProgress = { completed: true, bestTimeMs: 1, plays: 1, firstCompletedAt: null };

describe('story', () => {
  it('mỗi màn có vật phẩm và lời dẫn đủ hai thứ tiếng', () => {
    expect(TOTAL_ITEMS).toBe(levelsJson.levels.length);
    for (const l of levelsJson.levels) {
      const s = levelStory(l.id);
      expect(s?.item.vi && s.item.en && s.story.vi && s.story.en).toBeTruthy();
    }
  });

  it('mỗi chủ đề có tên chương', () => {
    for (const th of themesJson.themes) {
      expect(chapterTitle(th.id as ThemeId, 'vi')).not.toBe('');
      expect(chapterTitle(th.id as ThemeId, 'en')).not.toBe('');
    }
  });

  it('đếm vật phẩm theo số màn đã thắng', () => {
    expect(collectedCount({})).toBe(0);
    expect(collectedCount({ '1': done, '2': { ...done, completed: false }, '7': done })).toBe(2);
    expect(itemName(1, 'vi')).toBe('Lá phong đỏ');
  });

  it('cốt truyện Cuốn sổ của ông: mở đầu 3 trang, 9 lá thư và trang cuối (D-035)', () => {
    expect(prologuePages('vi')).toHaveLength(3);
    expect(prologuePages('en').every((p) => p.length > 0)).toBe(true);
    const themes = [...themesJson.themes].sort((a, b) => a.order - b.order);
    themes.forEach((th, i) => {
      const key = letterKeyOf(th.id as ThemeId);
      expect(key).toBe(i === themes.length - 1 ? EPILOGUE_KEY : th.id);
      expect(letterText(key, 'vi')).not.toBe('');
      expect(letterText(key, 'en')).not.toBe('');
    });
  });

  it('chỉ mở thư khi đủ mọi màn của chương và chưa đọc', () => {
    const ids = [1, 2, 3, 4, 5];
    const all = Object.fromEntries(ids.map((id) => [String(id), done]));
    expect(unreadLetter('forest', ids, { '1': done }, [])).toBeNull();
    expect(unreadLetter('forest', ids, all, undefined)).toBe('forest');
    expect(unreadLetter('forest', ids, all, ['forest'])).toBeNull();
    expect(unreadLetter('aurora', ids, all, ['forest'])).toBe(EPILOGUE_KEY);
  });

  it('ngôi nhà: mỗi chủ đề đúng một phòng, có tên hai thứ tiếng (D-036)', () => {
    const ids = houseRows().flatMap((r) => r.rooms);
    expect([...ids].sort()).toEqual(themesJson.themes.map((th) => th.id).sort());
    for (const id of ids) {
      expect(roomName(id, 'vi')).not.toBe('');
      expect(roomName(id, 'en')).not.toBe('');
    }
  });
});
