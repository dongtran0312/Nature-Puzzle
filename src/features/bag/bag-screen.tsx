import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { MenuButton } from '@/components/menu-button';
import { ScreenHeader } from '@/components/screen-header';
import { colors, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { levelImage, levelsOfTheme, THEMES } from '@/data/levelRepository';
import {
  chapterTitle,
  collectedCount,
  EPILOGUE_KEY,
  itemName,
  letterKeyOf,
  TOTAL_ITEMS,
} from '@/data/story';
import { LetterDialog, StoryIntro } from '@/features/story/story-overlays';

/** Túi hành trang: mỗi màn thắng cho một vật phẩm, hiện như con tem cắt từ ảnh của màn (D-024). */
export function BagScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const progress = useAppStore((s) => s.progress.levels);
  const [letter, setLetter] = useState<string | null>(null);
  const [intro, setIntro] = useState(false);
  const markRead = (key: string) => {
    const store = useAppStore.getState();
    const read = store.settings.lettersRead ?? [];
    if (!read.includes(key)) store.updateSettings({ lettersRead: [...read, key] });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScreenHeader title={t('bag.title')} />
      <ScrollView contentContainerStyle={styles.list}>
        <Text style={styles.intro}>
          {t('bag.intro', { count: collectedCount(progress), total: TOTAL_ITEMS })}
        </Text>
        <View style={styles.card} testID="bag-letters">
          <Text style={styles.cardTitle}>{t('bag.letters')}</Text>
          <Text style={styles.chapterName}>{t('bag.lettersHint')}</Text>
          <MenuButton label={t('bag.prologue')} onPress={() => setIntro(true)} />
          {THEMES.map((theme, ti) => {
            const open = levelsOfTheme(theme.id).every((l) => progress[String(l.id)]?.completed);
            const key = letterKeyOf(theme.id);
            const label = key === EPILOGUE_KEY ? t('bag.epilogue') : chapterTitle(theme.id, lang);
            return (
              <Pressable
                key={theme.id}
                disabled={!open}
                onPress={() => {
                  markRead(key);
                  setLetter(key);
                }}
                accessibilityRole="button"
                accessibilityState={{ disabled: !open }}
                style={[styles.letterRow, !open && styles.missing]}
                testID={`bag-letter-${theme.id}`}>
                <Text style={styles.letterIcon}>{open ? '✉️' : '🔒'}</Text>
                <Text style={styles.letterName}>{`${ti + 1}. ${label}`}</Text>
                {!open ? <Text style={styles.count}>{t('bag.letterLocked')}</Text> : null}
              </Pressable>
            );
          })}
        </View>
        {THEMES.map((theme, ti) => {
          const levels = levelsOfTheme(theme.id);
          const got = levels.filter((l) => progress[String(l.id)]?.completed).length;
          return (
            <View key={theme.id} style={styles.card} testID={`bag-${theme.id}`}>
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: theme.accentColor }]}>
                  {t('bag.chapter', { index: ti + 1, name: theme.name[lang] })}
                </Text>
                <Text style={styles.count}>{`${got}/${levels.length}`}</Text>
              </View>
              <Text style={styles.chapterName}>{chapterTitle(theme.id, lang)}</Text>
              <View style={styles.items}>
                {levels.map((level) => {
                  const has = !!progress[String(level.id)]?.completed;
                  const name = has ? itemName(level.id, lang) : '???';
                  return (
                    <View
                      key={level.id}
                      style={[styles.item, !has && styles.missing]}
                      accessible
                      accessibilityLabel={has ? name : t('bag.missing')}>
                      <View
                        style={[styles.stamp, { borderColor: has ? '#E0A030' : colors.border }]}>
                        {has ? (
                          <Image source={levelImage(level)} style={styles.img} contentFit="cover" />
                        ) : (
                          <Text style={styles.lock}>🔒</Text>
                        )}
                      </View>
                      <Text numberOfLines={2} style={styles.itemName}>
                        {name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <AdBanner />
      {letter ? <LetterDialog letterKey={letter} onClose={() => setLetter(null)} /> : null}
      {intro ? <StoryIntro onDone={() => setIntro(false)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.md, gap: spacing.md },
  intro: { ...typography.caption, color: colors.textMuted },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cardTitle: { ...typography.button, fontSize: 16 },
  count: { ...typography.caption, color: colors.textMuted },
  chapterName: { ...typography.caption, color: colors.textMuted },
  items: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  item: { width: '19%', alignItems: 'center', gap: 4 },
  missing: { opacity: 0.6 },
  stamp: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  img: { width: '100%', height: '100%' },
  lock: { fontSize: 18 },
  itemName: { fontSize: 11, color: colors.text, textAlign: 'center' },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  letterIcon: { fontSize: 18 },
  letterName: { ...typography.body, color: colors.text, flex: 1 },
});
