import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { ScreenHeader } from '@/components/screen-header';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { MIN_TOUCH, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { levelImage, levelsOfTheme } from '@/data/levelRepository';
import type { LevelConfig, ThemeConfig } from '@/data/models';
import { collectedCount, itemName, letterKeyOf, roomName, TOTAL_ITEMS } from '@/data/story';
import { isLevelUnlocked } from '@/data/unlock';
import { LetterDialog } from '@/features/story/story-overlays';
import { formatClock } from '@/game/timer';
import { getServices } from '@/services';

const WALL = '#C9A97A';
const WALL_LIT = '#E6CF9E';
const WOOD = '#5A3A26';
const WOOD_DARK = '#4A2F1F';
const SHELF = '#7A4B32';
const PAPER = '#FBF6EA';
const INK = '#2B2218';
const INK_MUTED = '#5C4A36';
const LAMP = '#F2C14E';

/** Một phòng trong ngôi nhà của ông: 5 khung tranh là 5 màn của chương (D-036). */
export function LevelsScreen({ theme }: { theme: ThemeConfig }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const levels = levelsOfTheme(theme.id);
  const progress = useAppStore((s) => s.progress.levels);
  const [letter, setLetter] = useState<string | null>(null);

  useEffect(() => {
    getServices().audio.playMusic(theme.id);
  }, [theme.id]);

  const doneLevels = levels.filter((l) => progress[String(l.id)]?.completed);
  const lit = doneLevels.length === levels.length;
  const next = levels.find((l) => !progress[String(l.id)]?.completed);
  // Khung tranh theo tỉ lệ ảnh 3:4; hàng trên 3 khung, hàng dưới 2 khung cùng cỡ.
  const frameW = Math.floor((width - spacing.md * 2 - spacing.md * 2 - spacing.md * 2) / 3);
  const openLetter = () => {
    const key = letterKeyOf(theme.id);
    const store = useAppStore.getState();
    const read = store.settings.lettersRead ?? [];
    if (!read.includes(key)) store.updateSettings({ lettersRead: [...read, key] });
    setLetter(key);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.headRow}>
        <View style={styles.flex}>
          <ScreenHeader title={roomName(theme.id, lang)} color={INK} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('bag.open', {
            count: collectedCount(progress),
            total: TOTAL_ITEMS,
          })}
          onPress={() => router.push('/bag')}
          testID="btn-bag"
          style={({ pressed }) => [styles.bagBtn, pressed && styles.pressed]}>
          <Text style={styles.bagText}>
            {t('bag.short', { count: collectedCount(progress), total: TOTAL_ITEMS })}
          </Text>
        </Pressable>
      </View>
      <Text style={styles.subtitle}>
        {t('room.subtitle', {
          index: theme.order,
          theme: theme.name[lang],
          done: doneLevels.length,
          total: levels.length,
        })}
      </Text>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.wall, { backgroundColor: lit ? WALL_LIT : WALL }]}>
          {lit ? <Text style={styles.litTag}>{t('room.lit')}</Text> : null}
          <View style={styles.row}>
            {levels.slice(0, 3).map((level, i) => (
              <Frame
                key={level.id}
                level={level}
                n={i + 1}
                w={frameW}
                isNext={next?.id === level.id}
              />
            ))}
          </View>
          <View style={styles.row}>
            {levels.slice(3).map((level, i) => (
              <Frame
                key={level.id}
                level={level}
                n={i + 4}
                w={frameW}
                isNext={next?.id === level.id}
              />
            ))}
          </View>
          <View style={styles.shelfBox}>
            <View style={styles.shelf} />
            <View style={styles.items}>
              {doneLevels.length === 0 ? (
                <Text style={styles.shelfEmpty}>{t('room.shelfEmpty')}</Text>
              ) : (
                doneLevels.map((l) => (
                  <Text key={l.id} style={styles.chip}>
                    {itemName(l.id, lang)}
                  </Text>
                ))
              )}
            </View>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !lit }}
          disabled={!lit}
          onPress={openLetter}
          testID="room-letter"
          style={({ pressed }) => [
            styles.letter,
            lit && styles.letterOpen,
            pressed && styles.pressed,
          ]}>
          <Text style={styles.letterIcon}>{lit ? '✉️' : '🔒'}</Text>
          <View style={styles.flex}>
            <Text style={styles.letterTitle}>
              {lit ? t('room.letterReady') : t('room.letterLocked')}
            </Text>
            {!lit ? <Text style={styles.letterHint}>{t('room.letterHint')}</Text> : null}
          </View>
        </Pressable>
      </ScrollView>
      <AdBanner />
      {letter ? <LetterDialog letterKey={letter} onClose={() => setLetter(null)} /> : null}
    </SafeAreaView>
  );
}

function Frame({
  level,
  n,
  w,
  isNext,
}: {
  level: LevelConfig;
  n: number;
  w: number;
  isNext: boolean;
}) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const progress = useAppStore((s) => s.progress.levels);
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const unlocked = isLevelUnlocked(level.id, progress, DEBUG_UNLOCK_ALL);
  const lp = progress[String(level.id)];
  const done = !!lp?.completed;
  const h = Math.round((w * 4) / 3);
  const pieces = level.cols * level.rows;
  const status = !unlocked
    ? t('levels.locked')
    : lp?.bestTimeMs != null
      ? t('levels.best', { time: formatClock(lp.bestTimeMs) })
      : t('levels.notPlayed');

  return (
    <View style={[styles.frameBox, { width: w }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${unlocked ? level.title[lang] : t('room.frame', { n })}, ${t('levels.pieces', { count: pieces })}, ${status}`}
        accessibilityState={{ disabled: !unlocked }}
        disabled={!unlocked}
        onPress={() => router.push(`/play/${level.id}`)}
        testID={`level-${level.id}`}
        style={({ pressed }) => [
          { width: w, height: h },
          done ? styles.framed : [styles.empty, isNext && styles.emptyNext],
          pressed && styles.pressed,
        ]}>
        {done ? (
          <Image source={levelImage(level)} style={styles.photo} contentFit="cover" />
        ) : (
          <Text style={styles.emptyText}>
            {unlocked ? t('room.tap') : `🔒 ${t('room.frame', { n })}`}
          </Text>
        )}
      </Pressable>
      <Text numberOfLines={2} style={styles.frameLabel}>
        {unlocked ? level.title[lang] : '???'}
      </Text>
      {done && lp?.bestTimeMs != null ? <Text style={styles.best}>{`✓ ${status}`}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#E9DCC0' },
  flex: { flex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md },
  bagBtn: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SHELF,
  },
  bagText: { ...typography.caption, color: PAPER, fontWeight: '700' },
  subtitle: { ...typography.caption, color: INK_MUTED, paddingHorizontal: spacing.md },
  scroll: { padding: spacing.md, gap: spacing.md },
  wall: { borderRadius: radius.md, padding: spacing.md, gap: spacing.md },
  litTag: {
    alignSelf: 'center',
    backgroundColor: LAMP,
    color: INK,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md },
  frameBox: { alignItems: 'center', gap: 4 },
  framed: {
    backgroundColor: WOOD,
    padding: 5,
    borderRadius: 4,
    borderBottomWidth: 3,
    borderBottomColor: WOOD_DARK,
  },
  photo: { width: '100%', height: '100%', borderRadius: 2 },
  empty: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: SHELF,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  emptyNext: { backgroundColor: PAPER, borderColor: LAMP },
  emptyText: { fontSize: 12, fontWeight: '600', color: INK_MUTED, textAlign: 'center' },
  frameLabel: { fontSize: 11, color: INK, textAlign: 'center' },
  best: { fontSize: 11, fontWeight: '700', color: '#2E5E3A' },
  shelfBox: { gap: 6 },
  shelf: { height: 10, backgroundColor: SHELF, borderRadius: 3 },
  items: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: PAPER,
    color: INK,
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  shelfEmpty: { fontSize: 12, color: INK_MUTED },
  letter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: PAPER,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: MIN_TOUCH,
    opacity: 0.85,
  },
  letterOpen: { opacity: 1, borderWidth: 2, borderColor: LAMP },
  letterIcon: { fontSize: 24 },
  letterTitle: { ...typography.button, fontSize: 14, color: INK },
  letterHint: { fontSize: 12, color: INK_MUTED },
  pressed: { opacity: 0.85 },
});
