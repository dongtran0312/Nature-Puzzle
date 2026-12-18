import { NoopAdsService } from './ads/NoopAdsService';
import type { AdsService } from './ads/AdsService';
import { NoopAudioService } from './audio/NoopAudioService';
import type { AudioService } from './audio/AudioService';
import type { BillingService } from './billing/BillingService';
import { StubBillingService } from './billing/StubBillingService';
import type { GamesService } from './games/GamesService';
import { NoopGamesService } from './games/NoopGamesService';
import { ExpoFileOps } from './storage/expoFileOps';
import { createJsonStore, type JsonStore } from './storage/jsonStore';

/**
 * Điểm duy nhất lấy các dịch vụ bên ngoài (SPEC §7). Giai đoạn 1 dùng toàn bản Noop/Stub;
 * các giai đoạn sau thay bằng bản thật ở đây (và tự lùi về Noop nếu thiếu cấu hình).
 */
export interface Services {
  ads: AdsService;
  games: GamesService;
  billing: BillingService;
  audio: AudioService;
  store: JsonStore;
}

function createAudio(): AudioService {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    // require lười: test và môi trường không có native module vẫn chạy với bản Noop.
    const { ExpoAudioService } =
      require('./audio/ExpoAudioService') as typeof import('./audio/ExpoAudioService');
    const { MUSIC, SFX } = require('./audio/audioAssets') as typeof import('./audio/audioAssets');
    /* eslint-enable @typescript-eslint/no-require-imports */
    return new ExpoAudioService({ music: MUSIC, sfx: SFX });
  } catch (e) {
    console.warn('[audio] fallback Noop', e);
    return new NoopAudioService();
  }
}

function createGames(): GamesService {
  // Chỉ bật khi đã cấu hình APP_ID (config plugin ghi vào manifest) và bản build có module native.
  if (!process.env.EXPO_PUBLIC_PGS_APP_ID) return new NoopGamesService();
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { PlayGamesModule } =
      require('../../modules/play-games') as typeof import('../../modules/play-games');
    const { PlayGamesService } =
      require('./games/PlayGamesService') as typeof import('./games/PlayGamesService');
    /* eslint-enable @typescript-eslint/no-require-imports */
    return PlayGamesModule ? new PlayGamesService(PlayGamesModule) : new NoopGamesService();
  } catch {
    return new NoopGamesService();
  }
}

function createAds(): AdsService {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { AdMobAdsService, resolveAdUnitIds } =
      require('./ads/AdMobAdsService') as typeof import('./ads/AdMobAdsService');
    const { IS_DEV_FLAVOR } = require('@/core/env') as typeof import('@/core/env');
    /* eslint-enable @typescript-eslint/no-require-imports */
    return new AdMobAdsService(
      resolveAdUnitIds(IS_DEV_FLAVOR, {
        banner: process.env.EXPO_PUBLIC_ADMOB_BANNER_ID,
        interstitial: process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID,
        rewarded: process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID,
      }),
    );
  } catch (e) {
    console.warn('[ads] fallback Noop', e);
    return new NoopAdsService();
  }
}

function createDefaultServices(): Services {
  const isTest = process.env.NODE_ENV === 'test';
  return {
    ads: isTest ? new NoopAdsService() : createAds(),
    games: isTest ? new NoopGamesService() : createGames(),
    billing: new StubBillingService(),
    audio: isTest ? new NoopAudioService() : createAudio(),
    store: createJsonStore(new ExpoFileOps()),
  };
}

let current: Services | null = null;

export function getServices(): Services {
  if (!current) current = createDefaultServices();
  return current;
}

/** Chỉ dùng trong test: thay một phần dịch vụ bằng bản giả. */
export function overrideServicesForTest(partial: Partial<Services>): void {
  current = { ...getServices(), ...partial };
}

export function resetServicesForTest(): void {
  current = null;
}

export type { AdsService, AudioService, BillingService, GamesService, JsonStore };
