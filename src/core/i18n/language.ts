/** Thuần TS (không import RN) để test được. Xem DECISIONS D-005. */
export const SUPPORTED_LANGUAGES = ['vi', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'vi';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

/**
 * Chọn ngôn ngữ: người chơi đã chọn trong Cài đặt > ngôn ngữ ưu tiên đầu tiên của máy
 * mà app hỗ trợ > tiếng Việt (mặc định, SPEC §11).
 */
export function resolveLanguage(
  deviceLanguageCodes: readonly (string | null | undefined)[],
  userChoice?: Language | null,
): Language {
  if (userChoice && isLanguage(userChoice)) return userChoice;
  for (const code of deviceLanguageCodes) {
    const base = code?.toLowerCase().split(/[-_]/)[0];
    if (isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}
