import { dailyFallbackImages } from '@/data/imageRegistry';
import { dailyParams, type DailySource } from '@/data/dailyLogic';
import { THEMES } from '@/data/levelRepository';
import type { PuzzleConfig } from '@/data/models';
import { dateSeed } from '@/data/progressLogic';

/** Dựng cấu hình màn chơi daily từ nguồn ảnh đã chọn (thuần, có test). */
export function dailyToPuzzle(
  date: string,
  source: DailySource,
  lang: 'vi' | 'en',
  labels: { title: string; offline: string },
): PuzzleConfig {
  const params = dailyParams(source.kind === 'remote' ? source.entry : null);
  const seed = dateSeed(date);
  // Hiệu ứng thắng/màu nhấn đổi theo ngày cho đa dạng (không ảnh hưởng tính công bằng).
  const theme = THEMES[seed % THEMES.length];
  return {
    kind: 'daily',
    key: date,
    title: source.kind === 'remote' ? source.entry.title[lang] : labels.title,
    subtitle: date,
    cols: params.cols,
    rows: params.rows,
    seed,
    rotation: params.rotation,
    timeLimitSec: params.timeLimitSec,
    previewLimit: params.previewLimit,
    ghostOpacity: params.ghostOpacity,
    winEffect: theme.winEffect,
    accentColor: theme.accentColor,
    image: source.kind === 'remote' ? source.uri : dailyFallbackImages[source.index],
    allowTimeBonus: false,
    daily: { date, offline: source.offline, submitScore: source.submitScore },
    musicTrack: 'menu',
  };
}
