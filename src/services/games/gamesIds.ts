import type { AchievementKey } from '@/data/achievements';

/**
 * ID Play Games lấy từ biến môi trường (xem docs/play_games_setup.md).
 * Phải viết tên biến đầy đủ để Metro thay giá trị lúc build. Rỗng = chưa cấu hình → bỏ qua.
 */
export const LEADERBOARD_IDS = {
  daily: process.env.EXPO_PUBLIC_PGS_LB_DAILY ?? '',
  streak: process.env.EXPO_PUBLIC_PGS_LB_STREAK ?? '',
};

export const ACHIEVEMENT_IDS: Record<AchievementKey, string> = {
  firstStep: process.env.EXPO_PUBLIC_PGS_ACH_FIRST_STEP ?? '',
  forestKeeper: process.env.EXPO_PUBLIC_PGS_ACH_FOREST_KEEPER ?? '',
  explorer: process.env.EXPO_PUBLIC_PGS_ACH_EXPLORER ?? '',
  auroraWitness: process.env.EXPO_PUBLIC_PGS_ACH_AURORA_WITNESS ?? '',
  quickHands: process.env.EXPO_PUBLIC_PGS_ACH_QUICK_HANDS ?? '',
  sharpEye: process.env.EXPO_PUBLIC_PGS_ACH_SHARP_EYE ?? '',
  rotationMaster: process.env.EXPO_PUBLIC_PGS_ACH_ROTATION_MASTER ?? '',
  hundredPieces: process.env.EXPO_PUBLIC_PGS_ACH_HUNDRED_PIECES ?? '',
  thousandPieces: process.env.EXPO_PUBLIC_PGS_ACH_THOUSAND_PIECES ?? '',
  newDay: process.env.EXPO_PUBLIC_PGS_ACH_NEW_DAY ?? '',
  streak7: process.env.EXPO_PUBLIC_PGS_ACH_STREAK_7 ?? '',
  streak30: process.env.EXPO_PUBLIC_PGS_ACH_STREAK_30 ?? '',
};
