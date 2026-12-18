/**
 * Sinh assets/config/levels.json, assets/config/themes.json và src/data/imageRegistry.ts
 * từ bảng độ khó SPEC §4.2. Chạy: `npm run gen:levels`.
 * Muốn cân bằng lại độ khó: sửa bảng THEMES dưới đây rồi chạy lại script (không sửa tay JSON).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

type Grid = [number, number];
type ThemeRow = {
  id: string;
  name: { vi: string; en: string };
  grids: Grid[];
  /** Số thứ tự màn trong chủ đề (1..5) có xoay mảnh. */
  rotation: number[];
  /** null = không giới hạn giờ. */
  secPerPiece: number | null;
  /** -1 = không giới hạn. */
  previewLimit: number;
  ghost: number;
  winEffect: string;
  accentColor: string;
  titles: { vi: string; en: string }[];
};

const ALL = [1, 2, 3, 4, 5];

export const THEMES: ThemeRow[] = [
  {
    id: 'forest',
    name: { vi: 'Rừng xanh', en: 'Forest' },
    grids: [
      [3, 3],
      [3, 4],
      [4, 4],
      [4, 5],
      [5, 5],
    ],
    rotation: [],
    secPerPiece: null,
    previewLimit: -1,
    ghost: 0.35,
    winEffect: 'leaves',
    accentColor: '#2E7D32',
    titles: [
      { vi: 'Lối mòn rừng phong đỏ', en: 'Red maple trail' },
      { vi: 'Nai dưới tán thông', en: 'Deer under the pines' },
      { vi: 'Nấm và rêu bên gốc cây', en: 'Mushrooms and moss' },
      { vi: 'Rừng tre trong sương', en: 'Misty bamboo forest' },
      { vi: 'Rừng nhiệt đới có vẹt', en: 'Rainforest parrots' },
    ],
  },
  {
    id: 'river',
    name: { vi: 'Sông suối', en: 'Rivers & streams' },
    grids: [
      [4, 4],
      [4, 5],
      [4, 6],
      [5, 6],
      [5, 7],
    ],
    rotation: [],
    secPerPiece: null,
    previewLimit: -1,
    ghost: 0.25,
    winEffect: 'water',
    accentColor: '#0277BD',
    titles: [
      { vi: 'Con suối đá cuội', en: 'Pebble stream' },
      { vi: 'Cầu gỗ qua sông', en: 'Wooden bridge' },
      { vi: 'Sông uốn khúc nhìn từ trên', en: 'Winding river from above' },
      { vi: 'Thuyền trên sông lúc hoàng hôn', en: 'Boat at sunset' },
      { vi: 'Bến sông mùa thu', en: 'Autumn riverbank' },
    ],
  },
  {
    id: 'mountain',
    name: { vi: 'Núi non', en: 'Mountains' },
    grids: [
      [4, 5],
      [4, 6],
      [5, 6],
      [5, 7],
      [6, 7],
    ],
    rotation: [],
    secPerPiece: 12,
    previewLimit: -1,
    ghost: 0.15,
    winEffect: 'mist',
    accentColor: '#5D4037',
    titles: [
      { vi: 'Đồi chè bậc thang', en: 'Tea hills' },
      { vi: 'Đỉnh núi tuyết và hồ', en: 'Snowy peak and lake' },
      { vi: 'Ruộng bậc thang mùa lúa chín', en: 'Golden rice terraces' },
      { vi: 'Đèo núi uốn lượn', en: 'Winding mountain pass' },
      { vi: 'Dãy núi đá vôi lúc bình minh', en: 'Limestone peaks at dawn' },
    ],
  },
  {
    id: 'sea',
    name: { vi: 'Biển & bờ cát', en: 'Sea & shore' },
    grids: [
      [4, 6],
      [5, 6],
      [5, 7],
      [6, 7],
      [6, 8],
    ],
    rotation: [4, 5],
    secPerPiece: 11,
    previewLimit: 3,
    ghost: 0,
    winEffect: 'bubbles',
    accentColor: '#00838F',
    titles: [
      { vi: 'Bình minh trên biển', en: 'Sunrise over the sea' },
      { vi: 'Bãi đá và hồ nước triều', en: 'Rock pools' },
      { vi: 'Rạn san hô và cá', en: 'Coral reef and fish' },
      { vi: 'Làng chài với thuyền thúng', en: 'Fishing village' },
      { vi: 'Vịnh đảo đá', en: 'Bay of rock islands' },
    ],
  },
  {
    id: 'waterfall',
    name: { vi: 'Thác nước', en: 'Waterfalls' },
    grids: [
      [5, 6],
      [5, 7],
      [6, 7],
      [6, 8],
      [6, 9],
    ],
    rotation: [4, 5],
    secPerPiece: 10,
    previewLimit: 3,
    ghost: 0,
    winEffect: 'water',
    accentColor: '#00695C',
    titles: [
      { vi: 'Thác nhỏ giữa rừng', en: 'Forest cascade' },
      { vi: 'Thác nhiều tầng', en: 'Tiered falls' },
      { vi: 'Thác và cầu vồng', en: 'Falls and rainbow' },
      { vi: 'Thác trong hang đá', en: 'Cave waterfall' },
      { vi: 'Thác lớn nhìn từ xa', en: 'Great falls from afar' },
    ],
  },
  {
    id: 'flowers',
    name: { vi: 'Đồng hoa', en: 'Flower fields' },
    grids: [
      [5, 7],
      [6, 7],
      [6, 8],
      [6, 9],
      [7, 9],
    ],
    rotation: [4, 5],
    secPerPiece: 9,
    previewLimit: 2,
    ghost: 0,
    winEffect: 'petals',
    accentColor: '#AD1457',
    titles: [
      { vi: 'Đồng hoa hướng dương', en: 'Sunflower field' },
      { vi: 'Hoa oải hương', en: 'Lavender rows' },
      { vi: 'Vườn tulip nhiều màu', en: 'Tulip garden' },
      { vi: 'Hoa dại và bướm', en: 'Wildflowers and butterflies' },
      { vi: 'Đồi hoa tam giác mạch', en: 'Buckwheat flower hills' },
    ],
  },
  {
    id: 'desert',
    name: { vi: 'Hoang mạc', en: 'Desert' },
    grids: [
      [6, 7],
      [6, 8],
      [6, 9],
      [7, 9],
      [7, 10],
    ],
    rotation: ALL,
    secPerPiece: 8.5,
    previewLimit: 2,
    ghost: 0,
    winEffect: 'sand',
    accentColor: '#E65100',
    titles: [
      { vi: 'Đồi cát và đoàn lạc đà', en: 'Dunes and camels' },
      { vi: 'Ốc đảo xanh', en: 'Green oasis' },
      { vi: 'Xương rồng nở hoa', en: 'Blooming cactus' },
      { vi: 'Vách đá đỏ', en: 'Red cliffs' },
      { vi: 'Sa mạc dưới trời sao', en: 'Desert under the stars' },
    ],
  },
  {
    id: 'snow',
    name: { vi: 'Băng tuyết', en: 'Snow & ice' },
    grids: [
      [6, 8],
      [6, 9],
      [7, 9],
      [7, 10],
      [8, 10],
    ],
    rotation: ALL,
    secPerPiece: 8,
    previewLimit: 1,
    ghost: 0,
    winEffect: 'snow',
    accentColor: '#1565C0',
    titles: [
      { vi: 'Rừng thông phủ tuyết', en: 'Snowy pine forest' },
      { vi: 'Ngôi nhà gỗ trong tuyết', en: 'Cabin in the snow' },
      { vi: 'Chim cánh cụt trên băng', en: 'Penguins on the ice' },
      { vi: 'Hang băng xanh', en: 'Blue ice cave' },
      { vi: 'Làng núi mùa đông', en: 'Winter mountain village' },
    ],
  },
  {
    id: 'cave',
    name: { vi: 'Hang động', en: 'Caves' },
    grids: [
      [6, 9],
      [7, 9],
      [7, 10],
      [8, 10],
      [8, 11],
    ],
    rotation: ALL,
    secPerPiece: 7.5,
    previewLimit: 1,
    ghost: 0,
    winEffect: 'fireflies',
    accentColor: '#4527A0',
    titles: [
      { vi: 'Nhũ đá và hồ ngầm', en: 'Stalactites and hidden lake' },
      { vi: 'Cửa hang có tia nắng', en: 'Sunbeams at the cave mouth' },
      { vi: 'Hang có rừng bên trong', en: 'Jungle inside a cave' },
      { vi: 'Hang phát sáng (đom đóm)', en: 'Glowing cave' },
      { vi: 'Thạch nhũ nhiều màu', en: 'Colorful formations' },
    ],
  },
  {
    id: 'aurora',
    name: { vi: 'Cực quang & trời đêm', en: 'Aurora & night sky' },
    grids: [
      [7, 9],
      [7, 10],
      [8, 10],
      [8, 11],
      [8, 12],
    ],
    rotation: ALL,
    secPerPiece: 7,
    previewLimit: 1,
    ghost: 0,
    winEffect: 'stars',
    accentColor: '#283593',
    titles: [
      { vi: 'Cực quang trên hồ đóng băng', en: 'Aurora over a frozen lake' },
      { vi: 'Dải Ngân Hà trên núi', en: 'Milky Way over the mountains' },
      { vi: 'Trăng tròn trên biển', en: 'Full moon over the sea' },
      { vi: 'Đèn lồng và đom đóm bên hồ', en: 'Lanterns and fireflies' },
      { vi: 'Cực quang và lều trại', en: 'Aurora camp' },
    ],
  },
];

export const DAILY_FALLBACK_COUNT = 14;

/** Giống src/game/timer.ts computeTimeLimitSec (script tự chứa để chạy bằng node). */
function timeLimitSec(pieces: number, secPerPiece: number | null, rotation: boolean): number {
  if (!secPerPiece) return 0;
  return Math.ceil((pieces * secPerPiece * (rotation ? 1.2 : 1)) / 10 - 1e-9) * 10;
}

export function buildLevels() {
  const levels = [];
  let id = 1;
  for (const theme of THEMES) {
    for (let i = 0; i < 5; i++) {
      const [cols, rows] = theme.grids[i];
      const rotation = theme.rotation.includes(i + 1);
      levels.push({
        id,
        themeId: theme.id,
        indexInTheme: i + 1,
        image: `images/themes/${theme.id}/${i + 1}.webp`,
        title: theme.titles[i],
        cols,
        rows,
        seed: id * 1000 + id,
        rotation,
        timeLimitSec: timeLimitSec(cols * rows, theme.secPerPiece, rotation),
        previewLimit: theme.previewLimit,
        ghostOpacity: theme.ghost,
      });
      id++;
    }
  }
  return { schemaVersion: 1, levels };
}

export function buildThemes() {
  return {
    schemaVersion: 1,
    themes: THEMES.map((t, i) => ({
      id: t.id,
      order: i + 1,
      name: t.name,
      cover: `images/ui/cover_${t.id}.webp`,
      music: `audio/music/${t.id}.ogg`,
      winEffect: t.winEffect,
      accentColor: t.accentColor,
      source: 'bundled',
    })),
  };
}

function registrySource(levels: { image: string }[], themes: { cover: string }[]): string {
  const lines = [
    '// TỰ SINH bởi tools/gen-levels.ts — không sửa tay.',
    '// Metro không require được đường dẫn động nên ảnh được tra qua map tĩnh (SPEC §8.2).',
    '',
    'export const levelImages: Record<string, number> = {',
    ...levels.map((l) => `  '${l.image}': require('../../assets/${l.image}'),`),
    '};',
    '',
    'export const coverImages: Record<string, number> = {',
    ...themes.map((t) => `  '${t.cover}': require('../../assets/${t.cover}'),`),
    '};',
    '',
    'export const dailyFallbackImages: number[] = [',
    ...Array.from(
      { length: DAILY_FALLBACK_COUNT },
      (_, i) => `  require('../../assets/images/daily_fallback/${i + 1}.webp'),`,
    ),
    '];',
    '',
  ];
  return lines.join('\n');
}

function main() {
  const root = join(dirname(new URL(import.meta.url).pathname), '..');
  const levels = buildLevels();
  const themes = buildThemes();
  const write = (rel: string, content: string) => {
    const file = join(root, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
    console.log('wrote', rel);
  };
  write('assets/config/levels.json', JSON.stringify(levels, null, 2) + '\n');
  write('assets/config/themes.json', JSON.stringify(themes, null, 2) + '\n');
  write('src/data/imageRegistry.ts', registrySource(levels.levels, themes.themes));
}

main();
