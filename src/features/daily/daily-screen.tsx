import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { colors, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import type { DailySource } from '@/data/dailyLogic';
import { utcDateString } from '@/data/progressLogic';
import { DAILY_UNLOCK_LEVEL, isCompleted } from '@/data/unlock';
import { GameScreen } from '@/features/gameplay/game-screen';
import { loadDaily } from '@/services/daily/dailyRepository';

import { dailyToPuzzle } from './daily-config';

/** Thử thách hôm nay: tải nguồn ảnh rồi dùng chung màn chơi (SPEC §5, §6). */
export function DailyScreen() {
  const { t, i18n } = useTranslation();
  const unlocked = useAppStore(
    (s) => DEBUG_UNLOCK_ALL || isCompleted(s.progress.levels, DAILY_UNLOCK_LEVEL),
  );
  const [date] = useState(() => utcDateString(new Date()));
  const [source, setSource] = useState<DailySource | null>(null);

  useEffect(() => {
    let alive = true;
    loadDaily(date)
      .then((s) => alive && setSource(s))
      .catch(
        () => alive && setSource({ kind: 'fallback', index: 0, offline: true, submitScore: false }),
      );
    return () => {
      alive = false;
    };
  }, [date]);

  if (!unlocked) return <Redirect href="/" />;
  if (!source) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.text}>{t('daily.loading')}</Text>
      </View>
    );
  }
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const config = dailyToPuzzle(date, source, lang, {
    title: t('daily.title'),
    offline: t('play.offline'),
  });
  return <GameScreen key={date} config={config} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  text: { ...typography.body, color: colors.textMuted },
});
