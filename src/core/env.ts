/**
 * Biến môi trường (SPEC §7.3). Chỉ biến tiền tố EXPO_PUBLIC_ mới vào bundle,
 * và phải truy cập bằng tên đầy đủ (không destructure) để Metro thay thế lúc build.
 */
export type Flavor = 'dev' | 'prod';

export const FLAVOR: Flavor = process.env.EXPO_PUBLIC_FLAVOR === 'prod' ? 'prod' : 'dev';

export const IS_DEV_FLAVOR = FLAVOR === 'dev';

/** Chỉ có tác dụng ở flavor dev (SPEC §4.1). */
export const DEBUG_UNLOCK_ALL =
  IS_DEV_FLAVOR && process.env.EXPO_PUBLIC_DEBUG_UNLOCK_ALL === 'true';

export const DAILY_BASE_URL = process.env.EXPO_PUBLIC_DAILY_BASE_URL ?? '';

/** Trang chính sách bảo mật (bắt buộc với Play Store khi có quảng cáo). */
export const PRIVACY_POLICY_URL = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL ?? '';
