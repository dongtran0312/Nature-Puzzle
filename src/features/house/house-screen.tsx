import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { MenuButton } from '@/components/menu-button';
import { DEBUG_UNLOCK_ALL } from '@/core/env';
import { radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { hungLevels, withHung } from '@/data/house';
import {
  getTheme,
  LEVELS_PER_THEME,
  levelImage,
  levelsOfTheme,
  THEMES,
} from '@/data/levelRepository';
import type { LevelConfig, ThemeId } from '@/data/models';
import { collectedCount, letterKeyOf, roomName, TOTAL_ITEMS } from '@/data/story';
import { isLevelUnlocked, isThemeUnlocked } from '@/data/unlock';
import { LetterDialog } from '@/features/story/story-overlays';
import { getServices } from '@/services';

import {
  type House3DMessage,
  type House3DState,
  House3DView,
  type RoomState,
  thumbKey,
} from './house3d-view';

const C = {
  night: '#1B2A44',
  ink: '#F4EFE3',
  muted: '#C5CFD8',
  lamp: '#F2C14E',
  paper: '#FBF6EA',
  wood: '#5A3A26',
  text: '#2B2218',
};
const ORDER: ThemeId[] = THEMES.map((th) => th.id);

/** Ngôi nhà của ông bản 3D: chạm phòng để vào, chạm khung sáng để treo tranh (D-038). */
export function HouseScreen({ focus }: { focus?: ThemeId }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const levels = useAppStore((s) => s.progress.levels);
  const settings = useAppStore((s) => s.settings);
  const justUnlocked = useAppStore((s) => s.justUnlockedTheme);
  const hung = useMemo(() => hungLevels(settings, levels), [settings, levels]);

  const [room, setRoom] = useState<ThemeId | null>(focus ?? null);
  const [letter, setLetter] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    const theme = justUnlocked ? THEMES.find((th) => th.id === justUnlocked) : undefined;
    const audio = getServices().audio;
    audio.playMusic(room ?? (theme ? theme.id : 'menu'));
    if (theme && !room) audio.playSfx('unlock');
    if (!justUnlocked) return;
    const id = setTimeout(() => useAppStore.getState().setJustUnlockedTheme(null), 2500);
    return () => clearTimeout(id);
  }, [justUnlocked, room]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (room) {
          setRoom(null);
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [room]),
  );

  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(null), 2800);
    return () => clearTimeout(id);
  }, [hint]);

  const unlockedTheme = useCallback(
    (id: ThemeId) => {
      const th = getTheme(id);
      return !!th && isThemeUnlocked(th.order, LEVELS_PER_THEME, levels, DEBUG_UNLOCK_ALL);
    },
    [levels],
  );
  const hungIn = (id: ThemeId) => levelsOfTheme(id).filter((l) => hung.has(l.id)).length;
  const current =
    ORDER.find((id) => unlockedTheme(id) && hungIn(id) < LEVELS_PER_THEME) ??
    [...ORDER].reverse().find((id) => unlockedTheme(id)) ??
    ORDER[0];

  // Trạng thái gửi sang cảnh 3D: tên phòng, khoá/mở, đèn và từng khung tranh.
  const scene = useMemo<House3DState>(() => {
    const rooms: House3DState['rooms'] = {};
    for (const id of ORDER) {
      const open = unlockedTheme(id);
      const lvls = levelsOfTheme(id);
      const count = lvls.filter((l) => hung.has(l.id)).length;
      const name = roomName(id, lang);
      const r: RoomState = {
        label: !open
          ? `🔒 ${name}`
          : id === justUnlocked
            ? `${name} · ${t('house.unlocked')}`
            : name,
        locked: !open,
        lit: count === LEVELS_PER_THEME,
        current: id === current,
        slots: lvls.map((l) => {
          const done = !!levels[String(l.id)]?.completed;
          const s = hung.has(l.id)
            ? 'hung'
            : done
              ? 'pending'
              : open && isLevelUnlocked(l.id, levels, DEBUG_UNLOCK_ALL)
                ? 'next'
                : 'empty';
          return { s, img: thumbKey(l.image) };
        }),
      };
      rooms[id] = r;
    }
    return { focus: room, rooms };
  }, [unlockedTheme, hung, levels, lang, justUnlocked, current, room, t]);

  const openRoom = (id: ThemeId) => {
    if (!unlockedTheme(id)) {
      const idx = ORDER.indexOf(id);
      const prev = idx > 0 ? ORDER[idx - 1] : undefined;
      setHint(prev ? t('house.lockedHint', { name: roomName(prev, lang) }) : t('house.locked'));
      return;
    }
    getServices().audio.playSfx('button');
    setRoom(id);
  };

  const hang = (level: LevelConfig) => {
    const store = useAppStore.getState();
    const next = withHung(store.settings, store.progress.levels, level.id);
    store.updateSettings({ hung: next });
    getServices().audio.playSfx('snap');
    const th = level.themeId;
    const nowHung = levelsOfTheme(th).filter((l) => next.includes(l.id)).length;
    if (nowHung === LEVELS_PER_THEME) {
      getServices().audio.playSfx('win');
      const key = letterKeyOf(th);
      const read = store.settings.lettersRead ?? [];
      if (!read.includes(key)) store.updateSettings({ lettersRead: [...read, key] });
      setTimeout(() => setLetter(key), 1100);
    }
  };

  const onFrame = (id: ThemeId, i: number) => {
    const level = levelsOfTheme(id)[i];
    if (!level) return;
    const done = !!levels[String(level.id)]?.completed;
    if (hung.has(level.id)) router.push(`/play/${level.id}`);
    else if (done) hang(level);
    else if (isLevelUnlocked(level.id, levels, DEBUG_UNLOCK_ALL)) router.push(`/play/${level.id}`);
    else setHint(t('room.frameLater'));
  };

  const onMessage = (m: House3DMessage) => {
    if (m.type === 'room') openRoom(m.id);
    else if (m.type === 'frame' && m.id === room) onFrame(m.id, m.i);
  };

  const theme = room ? getTheme(room) : undefined;
  const lvls = room ? levelsOfTheme(room) : [];
  const pending = lvls.filter((l) => levels[String(l.id)]?.completed && !hung.has(l.id));
  const lit = room ? hungIn(room) === LEVELS_PER_THEME : false;
  const next = lvls.find(
    (l) => !levels[String(l.id)]?.completed && isLevelUnlocked(l.id, levels, DEBUG_UNLOCK_ALL),
  );
  const bagLabel = t('bag.short', { count: collectedCount(levels), total: TOTAL_ITEMS });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.head}>
        <IconButton
          label={t('common.back')}
          glyph="‹"
          onPress={() =>
            room ? setRoom(null) : router.canGoBack() ? router.back() : router.replace('/')
          }
          testID="btn-back"
        />
        <View style={styles.flex}>
          <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
            {room ? roomName(room, lang) : t('house.title')}
          </Text>
          <Text numberOfLines={1} style={styles.subtitle}>
            {room && theme
              ? t('room.subtitle', {
                  index: theme.order,
                  theme: theme.name[lang],
                  done: hungIn(room),
                  total: LEVELS_PER_THEME,
                })
              : t('house.tapRoom')}
          </Text>
        </View>
        <Text style={styles.count} testID="house-count">
          {t('house.count', { count: hung.size, total: TOTAL_ITEMS })}
        </Text>
      </View>

      <View style={styles.area} testID="house-area">
        <House3DView
          state={scene}
          onMessage={onMessage}
          loadingText={t('house.loading')}
          errorText={t('house.error')}
        />
        {hint ? (
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {hint}
          </Text>
        ) : null}
      </View>

      {room ? (
        <View style={styles.panel} testID="room-panel">
          {pending.length > 0 ? (
            <>
              <Text style={styles.panelText}>{t('room.tapHint')}</Text>
              <View style={styles.trayRow}>
                {pending.map((l) => (
                  <View
                    key={l.id}
                    style={styles.thumb}
                    accessible
                    accessibilityLabel={l.title[lang]}
                    testID={`pending-${l.id}`}>
                    <Image source={levelImage(l)} style={styles.photo} contentFit="cover" />
                  </View>
                ))}
                <View style={styles.flex}>
                  <MenuButton
                    label={t('room.hangForMe')}
                    variant="primary"
                    onPress={() => hang(pending[0])}
                    testID="btn-hang"
                  />
                </View>
              </View>
            </>
          ) : lit ? (
            <MenuButton
              label={t('room.letterReady')}
              variant="primary"
              onPress={() => setLetter(letterKeyOf(room))}
              testID="room-letter"
            />
          ) : next ? (
            <MenuButton
              label={t('room.playNext', { title: next.title[lang] })}
              variant="primary"
              onPress={() => router.push(`/play/${next.id}`)}
              testID="room-play"
            />
          ) : null}
          <View style={styles.panelRow}>
            <View style={styles.flex}>
              <MenuButton
                label={t('room.toHouse')}
                onPress={() => setRoom(null)}
                testID="room-close"
              />
            </View>
            <View style={styles.flex}>
              <MenuButton label={bagLabel} onPress={() => router.push('/bag')} testID="btn-bag" />
            </View>
          </View>
        </View>
      ) : (
        <View style={styles.panel}>
          <View style={styles.panelRow}>
            <View style={styles.flex}>
              <MenuButton
                label={t('house.goCurrent', { name: roomName(current, lang) })}
                variant="primary"
                onPress={() => openRoom(current)}
                testID="room-current"
              />
            </View>
            <MenuButton label={bagLabel} onPress={() => router.push('/bag')} testID="btn-bag" />
          </View>
        </View>
      )}
      {letter ? <LetterDialog letterKey={letter} onClose={() => setLetter(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.night },
  flex: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  title: { ...typography.heading, color: C.ink },
  subtitle: { ...typography.caption, color: C.muted },
  count: {
    ...typography.caption,
    fontWeight: '800',
    color: C.text,
    backgroundColor: C.lamp,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  area: { flex: 1, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  hint: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    backgroundColor: C.paper,
    color: C.text,
    borderRadius: radius.md,
    padding: spacing.md,
    ...typography.body,
    fontSize: 14,
    overflow: 'hidden',
  },
  panel: { backgroundColor: '#3A2A1D', padding: spacing.md, gap: spacing.sm },
  panelText: { ...typography.caption, color: '#E8D9BE' },
  panelRow: { flexDirection: 'row', gap: spacing.sm },
  trayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thumb: {
    width: 48,
    height: 64,
    borderWidth: 4,
    borderColor: C.wood,
    borderRadius: 3,
    backgroundColor: '#000',
  },
});
