/** Mua trong app — NGOÀI phạm vi bản đầu, chỉ chừa interface (SPEC §2). */
export interface Entitlements {
  removeAds: boolean;
}

export interface BillingService {
  getEntitlements(): Promise<Entitlements>;
  purchaseRemoveAds(): Promise<boolean>;
  restorePurchases(): Promise<Entitlements>;
}
