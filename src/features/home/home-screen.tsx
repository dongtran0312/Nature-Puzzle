import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuButton } from '@/components/menu-button';
import { FLAVOR, IS_DEV_FLAVOR } from '@/core/env';
import { colors, spacing, typography } from '@/core/theme';

/**
 * Màn hình chính (SPEC §6). Giai đoạn 1: khung trống, các nút chưa có chức năng.
 */
export function HomeScreen() {
  const { t } = useTranslation();

  // SPEC §6: Back ở màn hình chính → hỏi có thoát app không.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        Alert.alert(t('home.exitTitle'), t('home.exitMessage'), [
          { text: t('home.exitCancel'), style: 'cancel' },
          {
            text: t('home.exitConfirm'),
            style: 'destructive',
            onPress: () => BackHandler.exitApp(),
          },
        ]);
        return true;
      });
      return () => sub.remove();
    }, [t]),
  );

  const soon = t('home.comingSoon');

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {t('app.name')}
          </Text>
          <Text style={styles.tagline}>{t('app.tagline')}</Text>
        </View>

        <View style={styles.menu}>
          <MenuButton variant="primary" label={t('home.continue')} hint={soon} disabled />
          <MenuButton label={t('home.themes')} hint={soon} disabled />
          <MenuButton label={t('home.daily')} hint={soon} disabled />
          <View style={styles.row}>
            <View style={styles.rowItem}>
              <MenuButton label={t('home.leaderboards')} hint={soon} disabled />
            </View>
            <View style={styles.rowItem}>
              <MenuButton label={t('home.achievements')} hint={soon} disabled />
            </View>
          </View>
          <MenuButton label={t('home.settings')} hint={soon} disabled />
        </View>

        {IS_DEV_FLAVOR ? (
          <Text style={styles.flavor}>{t('debug.flavor', { flavor: FLAVOR })}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.xl,
  },
  header: { alignItems: 'center', gap: spacing.xs },
  title: { ...typography.title, color: colors.primary, textAlign: 'center' },
  tagline: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  menu: { gap: spacing.md, width: '100%', maxWidth: 480, alignSelf: 'center' },
  row: { flexDirection: 'row', gap: spacing.md },
  rowItem: { flex: 1 },
  flavor: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
});
