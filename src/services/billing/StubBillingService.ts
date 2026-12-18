import type { BillingService, Entitlements } from './BillingService';

/** SPEC §9.3: StubBillingService luôn trả false. */
export class StubBillingService implements BillingService {
  async getEntitlements(): Promise<Entitlements> {
    return { removeAds: false };
  }
  async purchaseRemoveAds(): Promise<boolean> {
    return false;
  }
  async restorePurchases(): Promise<Entitlements> {
    return { removeAds: false };
  }
}
