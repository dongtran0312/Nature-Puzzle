/** Phần hiện cốt truyện "Cuốn sổ của ông": mở đầu nhiều trang và lá thư cuối chương (D-035). */
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Dialog } from '@/components/dialog';
import { MenuButton } from '@/components/menu-button';
import { colors, radius, spacing, typography } from '@/core/theme';
import { EPILOGUE_KEY, letterText, prologuePages } from '@/data/story';

const PAPER = '#FBF6EA';
const INK = '#3E3222';

/** Phần mở đầu: từng trang một, có Bỏ qua. */
export function StoryIntro({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const pages = prologuePages(lang);
  const [page, setPage] = useState(0);
  const last = page >= pages.length - 1;

  return (
    <View style={styles.backdrop} testID="story-intro" accessibilityViewIsModal>
      <View style={styles.paper}>
        <Text accessibilityRole="header" style={styles.journal}>
          {t('story.journal')}
        </Text>
        <Text style={styles.text} testID="story-intro-text">
          {pages[page]}
        </Text>
        <Text style={styles.pageNo}>{`${page + 1}/${pages.length}`}</Text>
        <View style={styles.actions}>
          <MenuButton
            label={last ? t('story.open') : t('story.next')}
            variant="primary"
            onPress={() => (last ? onDone() : setPage(page + 1))}
            testID="story-intro-next"
          />
          {!last ? (
            <MenuButton label={t('story.skip')} onPress={onDone} testID="story-intro-skip" />
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** Lá thư của ông cuối chương, hoặc trang cuối sau màn 50. */
export function LetterDialog({ letterKey, onClose }: { letterKey: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  return (
    <Dialog
      title={letterKey === EPILOGUE_KEY ? t('story.epilogueTitle') : t('story.letterTitle')}
      testID="dlg-letter">
      <View style={styles.letter}>
        <Text style={styles.text}>{letterText(letterKey, lang)}</Text>
      </View>
      <MenuButton
        label={t('story.close')}
        variant="primary"
        onPress={onClose}
        testID="letter-close"
      />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(28, 42, 30, 0.97)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    zIndex: 30,
  },
  paper: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: PAPER,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  journal: { ...typography.heading, color: INK, textAlign: 'center' },
  text: { ...typography.body, color: INK, lineHeight: 24, fontStyle: 'italic' },
  pageNo: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  actions: { gap: spacing.sm },
  letter: { backgroundColor: PAPER, borderRadius: radius.md, padding: spacing.md },
});
