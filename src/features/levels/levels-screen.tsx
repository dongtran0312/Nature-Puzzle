import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { ScreenHeader } from '@/components/screen-header';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { colors, MIN_TOUCH, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { getTheme, levelImage, levelsOfTheme, themeCover, THEMES } from '@/data/levelRepository';
import type { LevelConfig, ThemeConfig } from '@/data/models';
import { chapterTitle, collectedCount, levelStory, TOTAL_ITEMS } from '@/data/story';
import { isLevelUnlocked } from '@/data/unlock';
import { formatClock } from '@/game/timer';
import { getServices } from '@/services';

/** Vị trí 5 điểm dừng trên bản đồ, tính theo tỉ lệ khung (từ dưới lên). */
const STOPS = [
  { x: 0.22, y: 0.86 },
  { x: 0.74, y: 0.68 },
  { x: 0.28, y: 0.49 },
  { x: 0.74, y: 0.3 },
  { x: 0.36, y: 0.11 },
];
const NODE = 76;

/** Pha màu nhấn với trắng: k = 0 giữ nguyên, k = 1 là trắng. */
function tint(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c + (255 - c) * k);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}
const DOT_GAP = 16;

/** Bản đồ hành trình của một chủ đề: 5 điểm dừng nối bằng con đường, kèm lời dẫn (D-024). */
export function LevelsScreen({ theme }: { theme: ThemeConfig }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const levels = levelsOfTheme(theme.id);
  const progress = useAppStore((s) => s.progress.levels);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    getServices().audio.playMusic(theme.id);
  }, [theme.id]);

  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const points = STOPS.map((p) => ({ x: p.x * size.w, y: p.y * size.h }));
  const dots: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / DOT_GAP));
    for (let k = 1; k < n; k++)
      dots.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }

  const next = levels.find((l) => !progress[String(l.id)]?.completed);
  const nextTheme = THEMES.find((th) => th.order === theme.order + 1);
  const storyHead = next
    ? t('journey.nextStop', { title: next.title[lang] })
    : t('journey.chapterDone', { name: theme.name[lang] });
  const storyText = next
    ? (levelStory(next.id)?.story[lang] ?? '')
    : nextTheme
      ? t('journey.nextChapter', { name: getTheme(nextTheme.id)?.name[lang] ?? '' })
      : t('win.allDone');

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: tint(theme.accentColor, 0.9) }]}
      edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.headRow}>
        <View style={styles.headTitle}>
          <ScreenHeader title={theme.name[lang]} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('bag.open', {
            count: collectedCount(progress),
            total: TOTAL_ITEMS,
          })}
          onPress={() => router.push('/bag')}
          testID="btn-bag"
          style={({ pressed }) => [
            styles.bagBtn,
            { backgroundColor: theme.accentColor },
            pressed && styles.pressed,
          ]}>
          <Text style={styles.bagText}>
            {t('bag.short', { count: collectedCount(progress), total: TOTAL_ITEMS })}
          </Text>
        </Pressable>
      </View>
      <Text style={styles.chapter}>{chapterTitle(theme.id, lang)}</Text>

      <View
        style={[styles.map, { backgroundColor: tint(theme.accentColor, 0.75) }]}
        onLayout={onLayout}>
        <Image
          source={themeCover(theme)}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={6}
          accessible={false}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tint(theme.accentColor, 0.85), opacity: 0.55 },
          ]}
        />
        {size.w > 0
          ? dots.map((d, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  { left: d.x - 4, top: d.y - 4, backgroundColor: theme.accentColor },
                ]}
              />
            ))
          : null}
        {levels.map((level, i) => (
          <Stop
            key={level.id}
            level={level}
            accent={theme.accentColor}
            isNext={next?.id === level.id}
            x={points[i].x}
            y={points[i].y}
          />
        ))}
      </View>

      <View style={styles.story}>
        <Text style={[styles.storyHead, { color: theme.accentColor }]}>{storyHead}</Text>
        <Text style={styles.storyText}>{storyText}</Text>
      </View>
      <AdBanner />
    </SafeAreaView>
  );
}

function Stop({
  level,
  accent,
  isNext,
  x,
  y,
}: {
  level: LevelConfig;
  accent: string;
  isNext: boolean;
  x: number;
  y: number;
}) {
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

  return (
    <View style={[styles.stop, { left: x - 70, top: y - NODE / 2 }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${level.title[lang]}, ${t('levels.pieces', { count: pieces })}, ${status}`}
        accessibilityState={{ disabled: !unlocked }}
        disabled={!unlocked}
        onPress={() => router.push(`/play/${level.id}`)}
        testID={`level-${level.id}`}
        style={({ pressed }) => [
          styles.node,
          { borderColor: done ? accent : isNext ? '#E0A030' : colors.surface },
          pressed && styles.pressed,
        ]}>
        {unlocked ? (
          <Image source={levelImage(level)} style={styles.thumb} contentFit="cover" />
        ) : (
          <Text style={styles.lock}>🔒</Text>
        )}
      </Pressable>
      <Text numberOfLines={2} style={styles.label}>
        {unlocked ? level.title[lang] : '???'}
      </Text>
      {done && lp?.bestTimeMs != null ? (
        <Text style={[styles.best, { color: accent }]}>{`✓ ${status}`}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md },
  headTitle: { flex: 1 },
  bagBtn: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagText: { ...typography.caption, color: colors.onPrimary, fontWeight: '700' },
  chapter: { ...typography.caption, color: colors.textMuted, paddingHorizontal: spacing.md },
  map: { flex: 1, margin: spacing.md, borderRadius: radius.lg, overflow: 'hidden' },
  dot: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 5,
    opacity: 0.85,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  stop: { position: 'absolute', width: 140, alignItems: 'center', gap: 4 },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 4,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
    elevation: 3,
  },
  pressed: { opacity: 0.85 },
  thumb: { width: '100%', height: '100%' },
  lock: { fontSize: 24 },
  label: {
    ...typography.caption,
    fontSize: 12,
    color: colors.text,
    textAlign: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  best: { fontSize: 11, fontWeight: '700' },
  story: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: 4,
  },
  storyHead: { ...typography.caption, fontWeight: '700' },
  storyText: { ...typography.body, fontSize: 14, color: colors.text, lineHeight: 20 },
});
