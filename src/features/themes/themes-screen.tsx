import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { ScreenHeader } from '@/components/screen-header';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { getTheme, LEVELS_PER_THEME, levelsOfTheme, THEMES } from '@/data/levelRepository';
import type { ThemeConfig } from '@/data/models';
import { collectedCount, houseRows, roomName, TOTAL_ITEMS } from '@/data/story';
import { isCompleted, isThemeUnlocked } from '@/data/unlock';
import { getServices } from '@/services';

/** Màu ngôi nhà (D-036). */
export const HOUSE = {
  night: '#22382B',
  ink: '#F4EFE3',
  muted: '#C9D6C2',
  dim: '#9FB39A',
  wood: '#7A4B32',
  lamp: '#F2C14E',
  lit: '#F6E3A6',
  litBorder: '#E8C766',
  paper: '#FBF6EA',
  dark: '#33493B',
  darkBorder: '#4A6152',
  text: '#22382B',
};

/** Bản đồ "Ngôi nhà của ông": mỗi chủ đề là một phòng, xếp theo tầng (D-036). */
export function ThemesScreen() {
  const { t } = useTranslation();
  const justUnlocked = useAppStore((s) => s.justUnlockedTheme);
  const levels = useAppStore((s) => s.progress.levels);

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
      <View style={styles.head}>
        <View style={styles.flex}>
          <ScreenHeader title={t('house.title')} color={HOUSE.ink} />
        </View>
        <Text style={styles.count} testID="house-count">
          {t('house.count', { count: collectedCount(levels), total: TOTAL_ITEMS })}
        </Text>
      </View>
      <Text style={styles.subtitle}>{t('house.subtitle')}</Text>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.roof} accessible={false} />
        {houseRows().map((row, ri) => (
          <View key={ri} style={styles.floor}>
            <Text style={styles.floorLabel}>{t(`house.${row.floor}`)}</Text>
            <View style={styles.rooms}>
              {row.rooms.map((id) => {
                const theme = getTheme(id);
                return theme ? (
                  <RoomCard key={id} theme={theme} fresh={id === justUnlocked} />
                ) : null;
              })}
            </View>
          </View>
        ))}
      </ScrollView>
      <AdBanner />
    </SafeAreaView>
  );
}

function RoomCard({ theme, fresh }: { theme: ThemeConfig; fresh: boolean }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const levels = useAppStore((s) => s.progress.levels);
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const unlocked = isThemeUnlocked(theme.order, LEVELS_PER_THEME, levels, DEBUG_UNLOCK_ALL);
  const done = levelsOfTheme(theme.id).filter((l) => isCompleted(levels, l.id)).length;
  const lit = done >= LEVELS_PER_THEME;
  const current = unlocked && !lit;
  const prev = THEMES.find((th) => th.order === theme.order - 1);
  const ink = lit || current ? HOUSE.text : HOUSE.dim;
  const room = roomName(theme.id, lang);
  const status = lit
    ? t('house.lit')
    : current
      ? t('house.current', { n: done + 1 })
      : prev
        ? t('house.lockedHint', { name: roomName(prev.id, lang) })
        : t('house.locked');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${room}, ${theme.name[lang]}, ${status}`}
      accessibilityState={{ disabled: !unlocked }}
      disabled={!unlocked}
      onPress={() => router.push(`/themes/${theme.id}`)}
      testID={`theme-${theme.id}`}
      style={({ pressed }) => [
        styles.card,
        lit ? styles.cardLit : current ? styles.cardCurrent : styles.cardDark,
        pressed && styles.pressed,
      ]}>
      <Text numberOfLines={2} style={[styles.room, { color: ink }]}>
        {room}
      </Text>
      <Text numberOfLines={1} style={[styles.theme, { color: ink }]}>
        {theme.name[lang]}
      </Text>
      <View style={styles.frames}>
        {Array.from({ length: LEVELS_PER_THEME }, (_, i) => (
          <View
            key={i}
            style={[
              styles.frame,
              i < done ? styles.frameFull : [styles.frameEmpty, { borderColor: ink }],
            ]}
          />
        ))}
      </View>
      <Text numberOfLines={2} style={[styles.status, { color: ink }]}>
        {status}
      </Text>
      {fresh ? <Text style={styles.ribbon}>{t('house.unlocked')}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: HOUSE.night },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.md },
  count: {
    ...typography.caption,
    fontWeight: '800',
    color: HOUSE.text,
    backgroundColor: HOUSE.lamp,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  subtitle: { ...typography.caption, color: HOUSE.muted, paddingHorizontal: spacing.md },
  list: { padding: spacing.md, gap: spacing.sm },
  roof: {
    alignSelf: 'center',
    width: 0,
    height: 0,
    borderLeftWidth: 160,
    borderRightWidth: 160,
    borderBottomWidth: 30,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: HOUSE.wood,
  },
  floor: { gap: 4 },
  floorLabel: { fontSize: 11, fontWeight: '600', color: HOUSE.dim },
  rooms: { flexDirection: 'row', gap: spacing.sm },
  card: { flex: 1, borderRadius: 10, padding: 10, minHeight: 44, gap: 2 },
  cardLit: { backgroundColor: HOUSE.lit, borderWidth: 1, borderColor: HOUSE.litBorder },
  cardCurrent: { backgroundColor: HOUSE.paper, borderWidth: 3, borderColor: HOUSE.lamp },
  cardDark: { backgroundColor: HOUSE.dark, borderWidth: 1, borderColor: HOUSE.darkBorder },
  pressed: { opacity: 0.85 },
  room: { fontSize: 14, fontWeight: '800', lineHeight: 18 },
  theme: { fontSize: 12, opacity: 0.85 },
  frames: { flexDirection: 'row', gap: 4, marginTop: 6 },
  frame: { width: 16, height: 12, borderRadius: 2 },
  frameFull: { backgroundColor: HOUSE.wood },
  frameEmpty: { borderWidth: 1.5, borderStyle: 'dashed' },
  status: { fontSize: 11, fontWeight: '600', marginTop: 4 },
  ribbon: {
    alignSelf: 'flex-start',
    marginTop: 4,
    backgroundColor: HOUSE.lamp,
    color: HOUSE.text,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
