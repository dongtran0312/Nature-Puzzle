import { hungLevels, withHung } from './house';
import type { LevelProgress } from './models';

const done: LevelProgress = { completed: true, bestTimeMs: 1, plays: 1, firstCompletedAt: null };

describe('tranh treo trong nhà (D-037)', () => {
  it('chưa có danh sách treo: mọi màn đã thắng coi như đã treo', () => {
    expect([...hungLevels({}, { '1': done, '2': { ...done, completed: false } })]).toEqual([1]);
  });

  it('đã có danh sách thì theo danh sách; chỉ treo được màn đã thắng', () => {
    const levels = { '1': done, '2': done };
    expect([...hungLevels({ hung: [1] }, levels)]).toEqual([1]);
    expect(withHung({ hung: [1] }, levels, 2)).toEqual([1, 2]);
    expect(withHung({ hung: [1] }, levels, 3)).toEqual([1]);
  });
});
