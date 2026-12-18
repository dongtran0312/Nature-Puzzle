import type { ComponentType } from 'react';

/**
 * Quảng cáo (SPEC §9.3). Bản thật AdMobAdsService làm ở giai đoạn 6.
 * Quy tắc: không bao giờ bắt người chơi chờ quảng cáo; lỗi → coi như không có quảng cáo.
 */
export type RewardKind = 'extraTime' | 'extraPreview';

export interface AdsService {
  /** Hiện form đồng ý UMP (nếu cần) rồi khởi tạo SDK. Gọi sau khi màn hình chính đã hiện. */
  initialize(): Promise<void>;
  /** Có cần hiện mục "Quyền riêng tư quảng cáo" trong Cài đặt không. */
  isPrivacyOptionsRequired(): boolean;
  /** Mở lại form đồng ý UMP. */
  showPrivacyOptions(): Promise<void>;

  /** Banner chỉ được hiện ở home / danh sách chủ đề / danh sách màn. */
  isBannerEnabled(): boolean;
  /** View banner của SDK (null khi không có quảng cáo). */
  readonly BannerView: ComponentType | null;
  /** Báo khi trạng thái quảng cáo đổi (vd. SDK vừa khởi tạo xong) để UI vẽ lại banner. */
  subscribe(listener: () => void): () => void;

  isInterstitialReady(): boolean;
  /** Hiện interstitial nếu đã tải xong; không thì bỏ qua ngay. Chính sách tần suất nằm ở game logic. */
  showInterstitial(): Promise<void>;

  /** Ẩn nút rewarded khi trả về false. */
  isRewardedReady(kind: RewardKind): boolean;
  /** Trả về true CHỈ khi nhận callback xác nhận phần thưởng. */
  showRewarded(kind: RewardKind): Promise<boolean>;

  /** Gọi khi entitlements.removeAds đổi: tắt banner + interstitial, giữ rewarded. */
  setRemoveAds(removeAds: boolean): void;
}
