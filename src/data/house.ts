/** Tranh treo trong ngôi nhà của ông (D-037). */
import type { LevelProgress, Settings } from './models';

type ProgressMap = Record<string, LevelProgress | undefined>;

/** Màn đã treo tranh. Trước bản có treo tranh, mọi màn đã thắng coi như đã treo. */
export function hungLevels(settings: Pick<Settings, 'hung'>, levels: ProgressMap): Set<number> {
  if (settings.hung) return new Set(settings.hung);
  return new Set(
    Object.keys(levels)
      .filter((id) => levels[id]?.completed)
      .map(Number),
  );
}

/** Danh sách treo mới sau khi treo màn `id` (chỉ treo được màn đã thắng). */
export function withHung(
  settings: Pick<Settings, 'hung'>,
  levels: ProgressMap,
  id: number,
): number[] {
  const set = hungLevels(settings, levels);
  if (levels[String(id)]?.completed) set.add(id);
  return [...set].sort((a, b) => a - b);
}
