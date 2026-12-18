import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { ScreenHeader } from '@/components/screen-header';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { colors, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { LEVELS_PER_THEME, levelsOfTheme, themeCover, THEMES } from '@/data/levelRepository';
import type { ThemeConfig } from '@/data/models';
import { isCompleted, isThemeUnlocked } from '@/data/unlock';
import { getServices } from '@/services';

/** Lưới 10 thẻ chủ đề (SPEC §6, §4.1). */
export function ThemesScreen() {
  const { t } = useTranslation();
  const justUnlocked = useAppStore((s) => s.justUnlockedTheme);

  useEffect(() => {
    // Mở khoá chủ đề mới: nhạc chủ đề mới vang lên (SPEC §4.1), còn lại nhạc menu.
    const theme = justUnlocked ? THEMES.find((th) => th.id === justUnlocked) : undefined;
    const audio = getServices().audio;
    audio.playMusic(theme ? theme.id : 'menu');
    if (theme) audio.playSfx('unlock');
    if (!justUnlocked) return;
    const id = setTimeout(() => useAppStore.getState().setJustUnlockedTheme(null), 2500);
    return () => clearTimeout(id);
  }, [justUnlocked]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScreenHeader title={t('themes.title')} />
      <FlatList
        data={THEMES}
        keyExtractor={(th) => th.id}
        numColumns={2}
        contentContainerStyle={styles.list}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => <ThemeCard theme={item} flip={item.id === justUnlocked} />}
      />
      <AdBanner />
    </SafeAreaView>
  );
}

function ThemeCard({ theme, flip }: { theme: ThemeConfig; flip: boolean }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const levels = useAppStore((s) => s.progress.levels);
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const unlocked = isThemeUnlocked(theme.order, LEVELS_PER_THEME, levels, DEBUG_UNLOCK_ALL);
  const done = levelsOfTheme(theme.id).filter((l) => isCompleted(levels, l.id)).length;
  const prev = THEMES.find((th) => th.order === theme.order - 1);
  const name = theme.name[lang];
  const cardW = (width - spacing.md * 3) / 2;

  // Lật thẻ khi vừa mở khoá: nửa đầu hiện mặt khoá, nửa sau hiện ảnh bìa.
  const turn = useSharedValue(flip ? 0 : 1);
  useEffect(() => {
    if (flip) turn.set(withDelay(300, withTiming(1, { duration: 900 })));
  }, [flip, turn]);
  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${(1 - turn.value) * 180}deg` }],
    opacity: turn.value >= 0.5 ? 1 : 0,
  }));
  const backStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 800 }, { rotateY: `${-turn.value * 180}deg` }],
    opacity: turn.value < 0.5 ? 1 : 0,
  }));

  const a11y = unlocked
    ? `${name}, ${t('themes.progress', { done, total: LEVELS_PER_THEME })}`
    : `${name}, ${t('themes.lockedHint', { name: prev?.name[lang] ?? '' })}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled: !unlocked }}
      disabled={!unlocked}
      onPress={() => router.push(`/themes/${theme.id}`)}
      testID={`theme-${theme.id}`}
      style={({ pressed }) => [{ width: cardW }, pressed && styles.pressed]}>
      <View style={[styles.card, { height: cardW * 1.25, borderColor: theme.accentColor }]}>
        <Animated.View style={[styles.face, frontStyle]}>
          <Image
            source={themeCover(theme)}
            style={[styles.cover, !unlocked && styles.coverLocked]}
            contentFit="cover"
          />
          {flip ? <Text style={styles.ribbon}>{t('themes.unlocked')}</Text> : null}
        </Animated.View>
        {!unlocked || flip ? (
          <Animated.View style={[styles.face, styles.lockFace, flip && backStyle]}>
            <Text style={styles.lockIcon}>🔒</Text>
            {prev ? (
              <Text style={styles.lockText}>
                {t('themes.lockedHint', { name: prev.name[lang] })}
              </Text>
            ) : null}
          </Animated.View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      <Text style={styles.meta}>{t('themes.progress', { done, total: LEVELS_PER_THEME })}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, gap: spacing.md },
  row: { gap: spacing.md },
  pressed: { opacity: 0.85 },
  card: {
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 2,
    backgroundColor: colors.surfaceMuted,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backfaceVisibility: 'hidden',
  },
  cover: { width: '100%', height: '100%' },
  coverLocked: { opacity: 0.35 },
  lockFace: {
    backgroundColor: 'rgba(28,42,30,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
    gap: spacing.sm,
  },
  lockIcon: { fontSize: 32 },
  lockText: {
    ...typography.caption,
    color: colors.onPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  ribbon: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    backgroundColor: colors.primary,
    color: colors.onPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    ...typography.caption,
  },
  name: { ...typography.button, color: colors.text, marginTop: spacing.xs },
  meta: { ...typography.caption, color: colors.textMuted },
});
