import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/core/theme';

import { IconButton } from './icon-button';

/** Thanh tiêu đề có nút quay lại (lùi một bước, SPEC §6). */
export function ScreenHeader({ title, color }: { title: string; color?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <View style={styles.bar}>
      <IconButton
        label={t('common.back')}
        glyph="‹"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        testID="btn-back"
      />
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[styles.title, color ? { color } : null]}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  title: { ...typography.heading, color: colors.text, flex: 1 },
});
