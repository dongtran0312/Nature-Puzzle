import { Redirect, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { getLevel, levelToPuzzle } from '@/data/levelRepository';
import { isLevelUnlocked } from '@/data/unlock';
import { useAppStore } from '@/data/appStore';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { GameScreen } from '@/features/gameplay/game-screen';

export default function PlayRoute() {
  const { levelId } = useLocalSearchParams<{ levelId: string }>();
  const { i18n } = useTranslation();
  const levels = useAppStore((s) => s.progress.levels);
  const id = Number(levelId);
  const level = getLevel(id);
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const config = useMemo(() => (level ? levelToPuzzle(level, lang) : null), [level, lang]);

  if (!level || !config || !isLevelUnlocked(id, levels, DEBUG_UNLOCK_ALL))
    return <Redirect href="/" />;
  // key: đổi màn (Màn tiếp) → dựng lại toàn bộ phiên chơi.
  return <GameScreen key={config.key} config={config} />;
}
