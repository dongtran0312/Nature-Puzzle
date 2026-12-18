import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { ScreenHeader } from '@/components/screen-header';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { colors, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { levelImage, levelsOfTheme } from '@/data/levelRepository';
import type { LevelConfig, ThemeConfig } from '@/data/models';
import { isLevelUnlocked } from '@/data/unlock';
import { formatClock } from '@/game/timer';
import { getServices } from '@/services';

/** Danh sách 5 màn của một chủ đề, kèm thời gian tốt nhất (SPEC §6). */
export function LevelsScreen({ theme }: { theme: ThemeConfig }) {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const levels = levelsOfTheme(theme.id);

  useEffect(() => {
    getServices().audio.playMusic(theme.id);
  }, [theme.id]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScreenHeader title={theme.name[lang]} />
      <FlatList
        data={levels}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => <LevelRow level={item} accent={theme.accentColor} />}
      />
      <AdBanner />
    </SafeAreaView>
  );
}

function LevelRow({ level, accent }: { level: LevelConfig; accent: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const progress = useAppStore((s) => s.progress.levels);
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const unlocked = isLevelUnlocked(level.id, progress, DEBUG_UNLOCK_ALL);
  const lp = progress[String(level.id)];
  const done = !!lp?.completed;
  const pieces = level.cols * level.rows;

  const status = !unlocked
    ? t('levels.locked')
    : lp?.bestTimeMs != null
      ? t('levels.best', { time: formatClock(lp.bestTimeMs) })
      : t('levels.notPlayed');
  const tags = [
    t('levels.pieces', { count: pieces }),
    level.rotation ? t('levels.rotation') : null,
    level.timeLimitSec > 0
      ? t('levels.timed', { time: formatClock(level.timeLimitSec * 1000) })
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('levels.level', { index: level.indexInTheme })}, ${level.title[lang]}, ${tags}, ${status}`}
      accessibilityState={{ disabled: !unlocked }}
      disabled={!unlocked}
      onPress={() => router.push(`/play/${level.id}`)}
      testID={`level-${level.id}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, !unlocked && styles.locked]}>
      <View style={[styles.thumbBox, { borderColor: done ? accent : colors.border }]}>
        {unlocked ? (
          <Image source={levelImage(level)} style={styles.thumb} contentFit="cover" />
        ) : (
          <Text style={styles.lock}>🔒</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.index}>{t('levels.level', { index: level.indexInTheme })}</Text>
        <Text numberOfLines={1} style={styles.title}>
          {level.title[lang]}
        </Text>
        <Text style={styles.meta}>{tags}</Text>
        <Text style={[styles.meta, done && { color: colors.primary }]}>
          {done ? '✓ ' : ''}
          {status}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, gap: spacing.md },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  locked: { opacity: 0.6 },
  thumbBox: {
    width: 84,
    height: 112,
    borderRadius: radius.sm,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  thumb: { width: '100%', height: '100%' },
  lock: { fontSize: 28 },
  info: { flex: 1, gap: 2 },
  index: { ...typography.caption, color: colors.textMuted },
  title: { ...typography.button, color: colors.text },
  meta: { ...typography.caption, color: colors.textMuted },
});
