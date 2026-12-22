import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dialog } from '@/components/dialog';
import { IconButton } from '@/components/icon-button';
import { MenuButton } from '@/components/menu-button';
import { IS_DEV_FLAVOR } from '@/core/env';
import { colors, MIN_TOUCH, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import {
  getLevel,
  getTheme,
  LEVELS,
  LEVELS_PER_THEME,
  levelsOfTheme,
  THEMES,
} from '@/data/levelRepository';
import type { PuzzleConfig } from '@/data/models';
import { markInterstitialShown, shouldShowInterstitial } from '@/data/progressLogic';
import { itemName, levelStory, unreadLetter } from '@/data/story';
import { LetterDialog } from '@/features/story/story-overlays';
import { unlocksNewTheme } from '@/data/unlock';
import { PuzzleCanvas } from '@/game/PuzzleCanvas';
import { formatClock } from '@/game/timer';
import { getServices } from '@/services';

import { useGameSession } from './use-game-session';

// Khay mảnh chờ nhỏ: 13% chiều cao màn, nhường chỗ cho bảng kín bề ngang (D-033).
const TRAY_RATIO = 0.13;
// Ảnh mẫu cao cố định ~150 px (≈17% chiều cao màn trên máy thấp), không phụ thuộc số mảnh (D-033).
const THUMB_H = 150;
const THUMB_H_RATIO = 0.17;

/** Cỡ ảnh mẫu: cao 150 px (tối đa 17% chiều cao màn), rộng theo đúng tỉ lệ ảnh. */
export function thumbSize(
  shape: { width: number; height: number },
  screenHeight: number,
): { w: number; h: number } {
  const h = Math.round(Math.min(THUMB_H, screenHeight * THUMB_H_RATIO));
  return { w: Math.round((h * shape.width) / shape.height), h };
}

export function GameScreen({ config }: { config: PuzzleConfig }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const s = useGameSession(config);
  const [askPreviewAd, setAskPreviewAd] = useState<false | 'ask' | 'notReady'>(false);
  const [viewing, setViewing] = useState(false);
  // Thẻ "Trang N" trước màn chưa thắng lần nào (D-035): 'pending' chờ vào lượt, 'open' đang hiện.
  const [storyCard, setStoryCard] = useState<'pending' | 'open' | 'done'>(() => {
    const lv = config.level;
    if (!lv || !levelStory(lv.id)) return 'done';
    return useAppStore.getState().progress.levels[String(lv.id)]?.completed ? 'done' : 'pending';
  });
  const phaseNow = s.phase;
  const pauseNow = s.pause;
  useEffect(() => {
    if (storyCard !== 'pending') return;
    if (phaseNow !== 'resume' && phaseNow !== 'playing') return;
    const id = setTimeout(() => {
      if (phaseNow === 'resume') {
        setStoryCard('done');
      } else {
        pauseNow();
        setStoryCard('open');
      }
    }, 0);
    return () => clearTimeout(id);
  }, [storyCard, phaseNow, pauseNow]);
  const lettersRead = useAppStore((st) => st.settings.lettersRead);
  const levelProgress = useAppStore((st) => st.progress.levels);

  const exitTo = useCallback(
    (path: '/' | '/themes' | '/daily' | `/themes/${string}`) => {
      if (router.canGoBack()) router.back();
      else router.replace(path);
    },
    [router],
  );
  const toList = useCallback(() => {
    if (config.level) exitTo(`/themes/${config.level.themeId}`);
    else exitTo('/');
  }, [config.level, exitTo]);

  // Nút Back Android: đang chơi → tạm dừng; đang dừng → chơi tiếp; còn lại → thoát (SPEC §3.4).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (viewing) {
        setViewing(false);
        return true;
      }
      if (askPreviewAd) {
        setAskPreviewAd(false);
        return true;
      }
      switch (s.phase) {
        case 'playing':
          s.pause();
          return true;
        case 'paused':
          s.resume();
          return true;
        case 'celebrating':
          return true;
        default:
          toList();
          return true;
      }
    });
    return () => sub.remove();
  }, [s, toList, viewing, askPreviewAd]);

  const onPreviewIn = () => {
    if (s.previewsLeft > 0) s.previewIn();
  };
  const onPreviewPress = () => {
    if (s.previewsLeft <= 0 && s.phase === 'playing') {
      setAskPreviewAd(getServices().ads.isRewardedReady('extraPreview') ? 'ask' : 'notReady');
    }
  };

  // ---- Điều hướng sau khi thắng ----
  const level = config.level;
  const nextLevel = level ? getLevel(level.id + 1) : undefined;
  const opensTheme =
    !!level &&
    !!s.result?.firstWin &&
    unlocksNewTheme(
      { id: level.id, themeId: level.themeId, indexInTheme: level.indexInTheme },
      LEVELS_PER_THEME,
      LEVELS.length,
    );
  const nextTheme = opensTheme
    ? THEMES.find((th) => th.order === level!.themeOrder + 1)
    : undefined;
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  // Lá thư của ông khi lượt thắng này ghép đủ chương (D-035); hiện trước hộp thắng.
  const letterKey =
    level && s.phase === 'won'
      ? unreadLetter(
          level.themeId,
          levelsOfTheme(level.themeId).map((l) => l.id),
          levelProgress,
          lettersRead,
        )
      : null;

  const maybeInterstitial = async () => {
    const store = useAppStore.getState();
    const now = new Date();
    if (!shouldShowInterstitial(store.progress, now, config.kind)) return;
    const ads = getServices().ads;
    if (!ads.isInterstitialReady()) return;
    await ads.showInterstitial();
    store.updateProgress((p) => markInterstitialShown(p, now));
  };

  const goNext = async () => {
    await maybeInterstitial();
    if (nextLevel) router.replace(`/play/${nextLevel.id}`);
    else toList();
  };
  const goNewTheme = async () => {
    await maybeInterstitial();
    if (nextTheme) useAppStore.getState().setJustUnlockedTheme(nextTheme.id);
    router.replace('/themes');
  };

  const trayHeight = Math.round(height * TRAY_RATIO);
  // Ảnh mẫu nhỏ ở góc phải (D-025, D-030): cao bằng một mảnh trên bảng, rộng theo đúng tỉ lệ
  // ảnh thật để thấy trọn bức ảnh, không cắt xén. Bảng ảnh dọc thường kín chiều ngang nên ước
  // theo bề rộng màn hình, không theo khung bảng (tránh vòng đo lại).
  const shape = s.prepared?.shape;
  const thumb = shape ? thumbSize(shape, height) : null;
  const clock =
    s.phase === 'loading' || s.phase === 'resume' ? '' : formatClock(s.clockMs, s.timed);
  const lowTime = s.timed && s.clockMs <= 10_000 && s.phase === 'playing';
  const previewBadge =
    s.previewLimit < 0 ? '∞' : String(Number.isFinite(s.previewsLeft) ? s.previewsLeft : 0);
  const previewLabel =
    s.previewLimit < 0
      ? t('play.previewUnlimited')
      : s.previewsLeft > 0
        ? t('play.previewLeft', { count: s.previewsLeft })
        : t('play.previewEmpty');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]} testID="game-screen">
      <View style={styles.header}>
        <View style={styles.headerMain}>
          <View style={styles.titleBox}>
            <Text numberOfLines={2} style={styles.title} testID="level-title">
              {config.title}
            </Text>
            <Text numberOfLines={1} style={styles.subtitle}>
              {config.subtitle}
              {config.daily?.offline ? ` · ${t('play.offline')}` : ''}
            </Text>
          </View>
          <View style={styles.topBar}>
            <IconButton
              label={t('play.pause')}
              glyph="❚❚"
              onPress={s.pause}
              disabled={s.phase !== 'playing'}
              testID="btn-pause"
            />
            <Text
              style={[styles.clock, lowTime && styles.clockLow]}
              testID="clock"
              accessibilityLiveRegion="polite">
              {clock}
            </Text>
            <View style={styles.flex} />
            <Text style={styles.placed} testID="placed">
              {t('play.placed', { placed: s.placed, total: s.total })}
            </Text>
            <IconButton
              label={previewLabel}
              glyph="👁"
              badge={previewBadge}
              dim={s.previewsLeft <= 0}
              disabled={s.phase !== 'playing'}
              onPressIn={onPreviewIn}
              onPressOut={s.previewOut}
              onPress={onPreviewPress}
              testID="btn-preview"
            />
          </View>

          <View style={styles.chips}>
            <Chip
              label={t('play.filterAll')}
              active={!s.edgeOnly}
              onPress={() => s.edgeOnly && s.toggleEdgeOnly()}
            />
            <Chip
              label={t('play.filterEdge')}
              active={s.edgeOnly}
              onPress={() => !s.edgeOnly && s.toggleEdgeOnly()}
            />
            {IS_DEV_FLAVOR ? (
              <Chip
                label={t('play.autoSolve')}
                active={false}
                onPress={s.autoSolve}
                testID="btn-autosolve"
              />
            ) : null}
          </View>
        </View>
        {thumb ? (
          <Image
            source={config.image}
            style={[
              styles.thumb,
              { width: thumb.w, height: thumb.h, borderColor: config.accentColor },
            ]}
            contentFit="fill"
            accessibilityLabel={t('play.sample')}
            testID="sample-thumb"
          />
        ) : null}
      </View>

      <View style={[styles.board, { paddingBottom: insets.bottom }]}>
        {s.prepared && s.source ? (
          <PuzzleCanvas
            shape={s.prepared.shape}
            atlas={s.prepared.atlas}
            source={s.source}
            controller={s.controller}
            ghostOpacity={config.ghostOpacity}
            accentColor={config.accentColor}
            winEffect={config.winEffect}
            trayHeight={trayHeight}
            trayColor={colors.surfaceMuted}
            onPick={s.onPick}
            onDrop={s.onDrop}
            onRotate={s.onRotate}
          />
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.loadingText}>{t('play.loading')}</Text>
          </View>
        )}
      </View>

      {s.phase === 'resume' ? (
        <Dialog title={t('play.resumeTitle')} message={t('play.resumeMessage')} testID="dlg-resume">
          <MenuButton label={t('play.resume')} variant="primary" onPress={s.resumeSaved} />
          <MenuButton label={t('play.restart')} onPress={s.restart} />
        </Dialog>
      ) : null}

      {s.phase === 'paused' && storyCard === 'open' && level ? (
        <Dialog
          title={t('story.page', { n: level.id, title: config.title })}
          message={levelStory(level.id)?.story[lang]}
          opaque
          testID="dlg-story">
          <MenuButton
            label={t('story.start')}
            variant="primary"
            onPress={() => {
              setStoryCard('done');
              s.resume();
            }}
            testID="story-start"
          />
        </Dialog>
      ) : null}

      {s.phase === 'paused' && storyCard !== 'open' ? (
        <Dialog title={t('play.paused')} opaque testID="dlg-pause">
          <MenuButton label={t('play.resume')} variant="primary" onPress={s.resume} />
          <MenuButton label={t('play.restart')} onPress={s.restart} />
          <MenuButton
            label={config.level ? t('play.toLevels') : t('play.toHome')}
            onPress={toList}
          />
        </Dialog>
      ) : null}

      {s.phase === 'timeup' ? (
        <Dialog title={t('play.timeUpTitle')} message={t('play.timeUpMessage')} testID="dlg-timeup">
          {s.canBonus && getServices().ads.isRewardedReady('extraTime') ? (
            <MenuButton label={t('play.bonusTime')} variant="primary" onPress={s.takeTimeBonus} />
          ) : null}
          <MenuButton label={t('play.restart')} onPress={s.restart} />
          <MenuButton label={t('play.exit')} onPress={toList} />
        </Dialog>
      ) : null}

      {askPreviewAd === 'notReady' ? (
        <Dialog title={t('play.previewEmpty')} message={t('play.adNotReady')}>
          <MenuButton label={t('common.ok')} onPress={() => setAskPreviewAd(false)} />
        </Dialog>
      ) : null}

      {askPreviewAd === 'ask' ? (
        <Dialog title={t('play.previewEmpty')} message={t('play.previewAd')}>
          <MenuButton
            label={t('play.watchAd')}
            variant="primary"
            onPress={() => {
              setAskPreviewAd(false);
              void s.takePreviewBonus();
            }}
          />
          <MenuButton label={t('common.cancel')} onPress={() => setAskPreviewAd(false)} />
        </Dialog>
      ) : null}

      {s.phase === 'won' && s.result && !viewing && letterKey ? (
        <LetterDialog
          letterKey={letterKey}
          onClose={() => {
            const store = useAppStore.getState();
            const read = store.settings.lettersRead ?? [];
            if (!read.includes(letterKey)) {
              store.updateSettings({ lettersRead: [...read, letterKey] });
            }
          }}
        />
      ) : null}

      {s.phase === 'won' && s.result && !viewing && !letterKey ? (
        <Dialog title={t('win.title')} testID="dlg-win">
          <View style={styles.stats}>
            <Stat label={t('win.time')} value={formatClock(s.result.timeMs)} />
            {s.result.bestMs != null ? (
              <Stat label={t('win.best')} value={formatClock(s.result.bestMs)} />
            ) : null}
          </View>
          {level && levelStory(level.id) ? (
            <Text style={styles.note} testID="win-healed">
              {t('story.healed', { n: level.id })}
            </Text>
          ) : null}
          {level && itemName(level.id, lang) ? (
            <Text style={styles.item} testID="win-item">
              {t('win.item', { name: itemName(level.id, lang) })}
            </Text>
          ) : null}
          {s.result.newBest ? <Text style={styles.badge}>{t('win.newBest')}</Text> : null}
          {config.daily ? <Text style={styles.note}>{t('win.dailyDone')}</Text> : null}
          {s.result.submitted ? <Text style={styles.note}>{t('win.submitted')}</Text> : null}
          {nextTheme ? (
            <Text style={styles.badge}>
              {t('win.themeUnlocked', { name: nextTheme.name[lang] })}
            </Text>
          ) : null}
          {level && !nextLevel ? <Text style={styles.badge}>{t('win.allDone')}</Text> : null}

          {nextTheme ? (
            <MenuButton label={t('win.toThemes')} variant="primary" onPress={goNewTheme} />
          ) : level && nextLevel ? (
            <MenuButton
              label={t('win.next')}
              variant="primary"
              onPress={goNext}
              testID="win-next"
            />
          ) : null}
          {config.level ? (
            <MenuButton
              label={t('win.toBag')}
              onPress={() => router.push('/bag')}
              testID="win-bag"
            />
          ) : null}
          {config.level ? <MenuButton label={t('win.replay')} onPress={s.restart} /> : null}
          <MenuButton label={t('win.viewImage')} onPress={() => setViewing(true)} />
          <MenuButton
            label={config.level ? t('play.toLevels') : t('win.home')}
            onPress={toList}
            testID="win-exit"
          />
        </Dialog>
      ) : null}

      {viewing ? (
        <Pressable
          style={styles.viewClose}
          onPress={() => setViewing(false)}
          accessibilityRole="button"
          accessibilityLabel={t('win.close')}>
          <Text style={styles.viewCloseText}>{t('win.close')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      hitSlop={6}
      testID={testID}
      style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

/** Màn chơi theo levelId; trả về null nếu id không hợp lệ. */
export function levelExists(id: number): boolean {
  const lv = getLevel(id);
  return !!lv && !!getTheme(lv.themeId);
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  headerMain: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
    minHeight: MIN_TOUCH + spacing.xs,
  },
  titleBox: { paddingHorizontal: spacing.sm, paddingTop: spacing.xs },
  title: { ...typography.button, color: colors.text },
  subtitle: { ...typography.caption, color: colors.textMuted },
  clock: {
    ...typography.heading,
    color: colors.text,
    fontVariant: ['tabular-nums'],
    minWidth: 64,
  },
  clockLow: { color: colors.danger },
  chips: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.text },
  chipTextActive: { color: colors.onPrimary },
  placed: { ...typography.caption, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  board: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  loadingText: { ...typography.body, color: colors.textMuted },
  stats: { flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center' },
  statLabel: { ...typography.caption, color: colors.textMuted },
  statValue: { ...typography.heading, color: colors.text, fontVariant: ['tabular-nums'] },
  badge: { ...typography.button, color: colors.primary, textAlign: 'center' },
  thumb: { borderRadius: radius.sm, borderWidth: 2, marginLeft: spacing.xs },
  item: { ...typography.button, color: '#B26A00', textAlign: 'center' },
  note: { ...typography.caption, color: colors.textMuted, textAlign: 'center' },
  viewClose: {
    position: 'absolute',
    bottom: spacing.xl,
    alignSelf: 'center',
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    zIndex: 30,
  },
  viewCloseText: { ...typography.button, color: colors.onPrimary },
});
