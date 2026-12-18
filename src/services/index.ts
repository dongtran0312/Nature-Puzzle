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

function createDefaultServices(): Services {
  const isTest = process.env.NODE_ENV === 'test';
  return {
    ads: new NoopAdsService(),
    games: new NoopGamesService(),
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
