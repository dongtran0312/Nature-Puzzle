import { createElement } from 'react';
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from 'react-native-google-mobile-ads';

import type { AdsService, RewardKind } from './AdsService';

export type AdUnitIds = { banner: string; interstitial: string; rewarded: string };

/** Bản dev hoặc thiếu ID thật → luôn dùng TestIds (SPEC §9.3). */
export function resolveAdUnitIds(isDev: boolean, env: Partial<AdUnitIds>): AdUnitIds {
  const pick = (real: string | undefined, test: string) => (!isDev && real ? real : test);
  return {
    banner: pick(env.banner, TestIds.BANNER),
    interstitial: pick(env.interstitial, TestIds.INTERSTITIAL),
    rewarded: pick(env.rewarded, TestIds.REWARDED),
  };
}

const RETRY_MS = [15_000, 30_000, 60_000, 120_000];

/**
 * AdMob + UMP. Quy tắc: không bao giờ bắt người chơi chờ; lỗi → coi như không có quảng cáo.
 * Chính sách tần suất interstitial nằm ở progressLogic (shouldShowInterstitial).
 */
export class AdMobAdsService implements AdsService {
  private ready = false;
  private canRequest = false;
  private privacyRequired = false;
  private removeAds = false;
  private interstitial: InterstitialAd | null = null;
  private rewarded: RewardedAd | null = null;
  private retries = { interstitial: 0, rewarded: 0 };
  private listeners = new Set<() => void>();

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit() {
    for (const l of this.listeners) l();
  }

  readonly BannerView = () => {
    if (!this.isBannerEnabled()) return null;
    return createElement(BannerAd, {
      unitId: this.ids.banner,
      // Cỡ cố định 320×50, nhỏ nhất AdMob cho phép, thay cho banner tự giãn hết bề ngang (chủ dự án, 21/12/2026).
      size: BannerAdSize.BANNER,
      onAdFailedToLoad: () => undefined,
    });
  };

  constructor(private readonly ids: AdUnitIds) {}

  async initialize(): Promise<void> {
    if (this.ready) return;
    try {
      const info = await AdsConsent.gatherConsent();
      this.canRequest = info.canRequestAds;
      this.privacyRequired =
        info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
    } catch (e) {
      console.warn('[ads] consent', e);
      // Không lấy được trạng thái mới: dùng kết quả đồng ý đã lưu (nếu có).
      try {
        const info = await AdsConsent.getConsentInfo();
        this.canRequest = info.canRequestAds;
      } catch {
        this.canRequest = false;
      }
    }
    if (!this.canRequest) return;
    try {
      await mobileAds().initialize();
      this.ready = true;
      this.emit();
      this.loadInterstitial();
      this.loadRewarded();
    } catch (e) {
      console.warn('[ads] init', e);
    }
  }

  isPrivacyOptionsRequired(): boolean {
    return this.privacyRequired;
  }

  async showPrivacyOptions(): Promise<void> {
    try {
      const info = await AdsConsent.showPrivacyOptionsForm();
      this.canRequest = info.canRequestAds;
      if (this.canRequest && !this.ready) await this.initialize();
    } catch (e) {
      console.warn('[ads] privacy form', e);
    }
  }

  isBannerEnabled(): boolean {
    return this.ready && !this.removeAds;
  }

  isInterstitialReady(): boolean {
    return this.ready && !this.removeAds && !!this.interstitial?.loaded;
  }

  async showInterstitial(): Promise<void> {
    const ad = this.interstitial;
    if (!this.isInterstitialReady() || !ad) return;
    await new Promise<void>((resolve) => {
      const done = () => {
        ad.removeAllListeners();
        this.interstitial = null;
        this.loadInterstitial();
        resolve();
      };
      ad.addAdEventListener(AdEventType.CLOSED, done);
      ad.addAdEventListener(AdEventType.ERROR, done);
      ad.show().catch(done);
    });
  }

  isRewardedReady(_kind: RewardKind): boolean {
    return this.ready && !!this.rewarded?.loaded;
  }

  async showRewarded(_kind: RewardKind): Promise<boolean> {
    const ad = this.rewarded;
    if (!this.ready || !ad?.loaded) return false;
    return new Promise<boolean>((resolve) => {
      let earned = false;
      const done = () => {
        ad.removeAllListeners();
        this.rewarded = null;
        this.loadRewarded();
        resolve(earned);
      };
      // Chỉ cộng thưởng khi có callback xác nhận (SPEC §9.3).
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      });
      ad.addAdEventListener(AdEventType.CLOSED, done);
      ad.addAdEventListener(AdEventType.ERROR, done);
      ad.show().catch(done);
    });
  }

  setRemoveAds(removeAds: boolean): void {
    this.removeAds = removeAds;
    this.emit();
  }

  private loadInterstitial() {
    if (!this.ready || this.removeAds) return;
    try {
      const ad = InterstitialAd.createForAdRequest(this.ids.interstitial);
      ad.addAdEventListener(AdEventType.LOADED, () => {
        this.retries.interstitial = 0;
      });
      ad.addAdEventListener(AdEventType.ERROR, () => {
        if (this.interstitial !== ad || ad.loaded) return;
        ad.removeAllListeners();
        this.interstitial = null;
        this.retry('interstitial', () => this.loadInterstitial());
      });
      this.interstitial = ad;
      ad.load();
    } catch (e) {
      console.warn('[ads] interstitial', e);
    }
  }

  private loadRewarded() {
    if (!this.ready) return;
    try {
      const ad = RewardedAd.createForAdRequest(this.ids.rewarded);
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        this.retries.rewarded = 0;
      });
      ad.addAdEventListener(AdEventType.ERROR, () => {
        if (this.rewarded !== ad || ad.loaded) return;
        ad.removeAllListeners();
        this.rewarded = null;
        this.retry('rewarded', () => this.loadRewarded());
      });
      this.rewarded = ad;
      ad.load();
    } catch (e) {
      console.warn('[ads] rewarded', e);
    }
  }

  private retry(kind: 'interstitial' | 'rewarded', fn: () => void) {
    const n = this.retries[kind]++;
    setTimeout(fn, RETRY_MS[Math.min(n, RETRY_MS.length - 1)]);
  }
}
