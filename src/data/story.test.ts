import levelsJson from '../../assets/config/levels.json';
import themesJson from '../../assets/config/themes.json';

import { chapterTitle, collectedCount, itemName, levelStory, TOTAL_ITEMS } from './story';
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
});
