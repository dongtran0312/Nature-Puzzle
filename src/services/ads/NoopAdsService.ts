import type { AdsService } from './AdsService';

/** Không có quảng cáo: dùng cho test và khi AdMob lỗi/tắt. */
export class NoopAdsService implements AdsService {
  readonly BannerView = null;
  subscribe(): () => void {
    return () => undefined;
  }
  async initialize(): Promise<void> {}
  isPrivacyOptionsRequired(): boolean {
    return false;
  }
  async showPrivacyOptions(): Promise<void> {}
  isBannerEnabled(): boolean {
    return false;
  }
  isInterstitialReady(): boolean {
    return false;
  }
  async showInterstitial(): Promise<void> {}
  isRewardedReady(): boolean {
    return false;
  }
  async showRewarded(): Promise<boolean> {
    return false;
  }
  setRemoveAds(): void {}
}
