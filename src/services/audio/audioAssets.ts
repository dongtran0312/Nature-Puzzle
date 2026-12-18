/* eslint-disable @typescript-eslint/no-require-imports -- asset cần require tĩnh cho Metro */
import type { MusicTrack, SfxName } from './AudioService';

/** require tĩnh để Metro đóng gói file (đường dẫn khớp themes.json / tools/check-assets.ts). */
export const MUSIC: Record<MusicTrack, number> = {
  menu: require('../../../assets/audio/music/menu.ogg'),
  forest: require('../../../assets/audio/music/forest.ogg'),
  river: require('../../../assets/audio/music/river.ogg'),
  mountain: require('../../../assets/audio/music/mountain.ogg'),
  sea: require('../../../assets/audio/music/sea.ogg'),
  waterfall: require('../../../assets/audio/music/waterfall.ogg'),
  flowers: require('../../../assets/audio/music/flowers.ogg'),
  desert: require('../../../assets/audio/music/desert.ogg'),
  snow: require('../../../assets/audio/music/snow.ogg'),
  cave: require('../../../assets/audio/music/cave.ogg'),
  aurora: require('../../../assets/audio/music/aurora.ogg'),
};

export const SFX: Record<SfxName, number> = {
  pickup: require('../../../assets/audio/sfx/pickup.ogg'),
  snap: require('../../../assets/audio/sfx/snap.ogg'),
  drop: require('../../../assets/audio/sfx/drop.ogg'),
  rotate: require('../../../assets/audio/sfx/rotate.ogg'),
  preview: require('../../../assets/audio/sfx/preview.ogg'),
  tick: require('../../../assets/audio/sfx/tick.ogg'),
  win: require('../../../assets/audio/sfx/win.ogg'),
  lose: require('../../../assets/audio/sfx/lose.ogg'),
  unlock: require('../../../assets/audio/sfx/unlock.ogg'),
  button: require('../../../assets/audio/sfx/button.ogg'),
};
