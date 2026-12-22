import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/ad-banner';
import { MenuButton } from '@/components/menu-button';
import { DEBUG_UNLOCK_ALL, FLAVOR, IS_DEV_FLAVOR } from '@/core/env';
import { colors, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { StoryIntro } from '@/features/story/story-overlays';
import { LEVELS } from '@/data/levelRepository';
import { displayedStreak, msUntilNextUtcDay, utcDateString } from '@/data/progressLogic';
import { DAILY_UNLOCK_LEVEL, isCompleted, nextLevelToPlay } from '@/data/unlock';
import { formatClock } from '@/game/timer';
import { getServices } from '@/services';
import { LEADERBOARD_IDS } from '@/services/games/gamesIds';
import { syncNow } from '@/services/sync/cloudSync';

const ALL_IDS = LEVELS.map((l) => l.id);

/** Đếm ngược tới 00:00 UTC; trả về [hôm nay UTC, ms còn lại]. */
function useUtcCountdown(): [string, number] {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return [utcDateString(now), msUntilNextUtcDay(now)];
}

function formatCountdown(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const rest = formatClock(ms - h * 3_600_000).padStart(5, '0');
  return `${h}:${rest}`;
}

/** Màn hình chính (SPEC §6). */
export function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const progress = useAppStore((s) => s.progress);
  const savedRun = useAppStore((s) => s.savedRun);
  const ready = useAppStore((s) => s.ready);
  const introSeen = useAppStore((s) => !!s.settings.storyIntroSeen);
  const [today, msLeft] = useUtcCountdown();
  const { games } = getServices();
  const [signedIn, setSignedIn] = useState(false);

  // Kiểm tra lại trạng thái đăng nhập mỗi lần quay về màn chính (đăng nhập tự động chạy ở _layout).
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      if (games.available) {
        games
          .isAuthenticated()
          .then((v) => alive && setSignedIn(v))
          .catch(() => undefined);
      }
      return () => {
        alive = false;
      };
    }, [games]),
  );

  const signIn = async () => {
    const ok = await games.signIn().catch(() => false);
    setSignedIn(ok);
    if (ok) void syncNow();
  };

  // SPEC §6: Back ở màn hình chính → hỏi có thoát app không.
  useFocusEffect(
    useCallback(() => {
      getServices().audio.playMusic('menu');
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

  const nextId = nextLevelToPlay(ALL_IDS, progress.levels);
  const dailyUnlocked = DEBUG_UNLOCK_ALL || isCompleted(progress.levels, DAILY_UNLOCK_LEVEL);
  const dailyDoneToday = !!progress.daily[today]?.completed;
  const streak = displayedStreak(progress.dailyStreak, today);

  const onContinue = () => {
    if (savedRun?.kind === 'level') router.push(`/play/${savedRun.key}`);
    else if (savedRun?.kind === 'daily' && savedRun.key === today) router.push('/daily');
    else router.push(`/play/${nextId}`);
  };

  const withGames = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      console.warn('[games]', e);
    }
  };

  const continueHint = savedRun ? t('home.continueRun') : t('home.levelLabel', { id: nextId });
  const dailyHint = !dailyUnlocked
    ? t('home.dailyLocked')
    : [
        dailyDoneToday ? t('home.dailyDone') : null,
        t('home.dailyNext', { time: formatCountdown(msLeft) }),
        streak > 0 ? t('home.streak', { count: streak }) : null,
      ]
        .filter(Boolean)
        .join(' · ');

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
          <MenuButton
            variant="primary"
            label={t('home.continue')}
            testID="home-continue"
            hint={continueHint}
            onPress={onContinue}
          />
          <MenuButton
            label={t('home.themes')}
            testID="home-themes"
            onPress={() => router.push('/themes')}
          />
          <MenuButton
            label={t('home.daily')}
            hint={dailyHint}
            disabled={!dailyUnlocked}
            onPress={() => router.push('/daily')}
          />
          {games.available && !signedIn ? (
            <MenuButton label={t('home.signInGames')} onPress={() => void signIn()} />
          ) : null}
          {games.available && signedIn ? (
            <View style={styles.row}>
              <View style={styles.rowItem}>
                <MenuButton
                  label={t('home.leaderboards')}
                  onPress={() => void withGames(() => games.showLeaderboard(LEADERBOARD_IDS.daily))}
                  disabled={!LEADERBOARD_IDS.daily}
                />
              </View>
              <View style={styles.rowItem}>
                <MenuButton
                  label={t('home.achievements')}
                  onPress={() => void withGames(() => games.showAchievements())}
                />
              </View>
            </View>
          ) : null}
          <MenuButton label={t('home.bag')} testID="home-bag" onPress={() => router.push('/bag')} />
          <MenuButton label={t('home.settings')} onPress={() => router.push('/settings')} />
        </View>

        {IS_DEV_FLAVOR ? (
          <Text style={styles.flavor}>{t('debug.flavor', { flavor: FLAVOR })}</Text>
        ) : null}
      </ScrollView>
      <AdBanner />
      {ready && !introSeen ? (
        <StoryIntro
          onDone={() => useAppStore.getState().updateSettings({ storyIntroSeen: true })}
        />
      ) : null}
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
