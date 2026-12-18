import { Redirect, useLocalSearchParams } from 'expo-router';

import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { useAppStore } from '@/data/appStore';
import { getTheme, LEVELS_PER_THEME } from '@/data/levelRepository';
import { isThemeUnlocked } from '@/data/unlock';
import { LevelsScreen } from '@/features/levels/levels-screen';

export default function ThemeLevelsRoute() {
  const { themeId } = useLocalSearchParams<{ themeId: string }>();
  const levels = useAppStore((s) => s.progress.levels);
  const theme = getTheme(themeId);
  if (!theme || !isThemeUnlocked(theme.order, LEVELS_PER_THEME, levels, DEBUG_UNLOCK_ALL)) {
    return <Redirect href="/themes" />;
  }
  return <LevelsScreen theme={theme} />;
}
