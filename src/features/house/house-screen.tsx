import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  BackHandler,
  type HostInstance,
  type LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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

import { ART_H, ART_W, HOUSE_ROOMS, type RoomShape, zoomFor } from './houseLayout';

const ART = require('../../../assets/images/ui/house.webp');

const C = {
  night: '#1B2A44',
  ink: '#F4EFE3',
  muted: '#C5CFD8',
  lamp: '#F2C14E',
  paper: '#FBF6EA',
  wood: '#5A3A26',
  text: '#2B2218',
  dim: 'rgba(8, 16, 28, 0.52)',
  warm: 'rgba(255, 220, 130, 0.16)',
};
const ORDER: ThemeId[] = THEMES.map((th) => th.id);

/** Ngôi nhà của ông: tranh nền mặt cắt, chạm phòng để phóng to, kéo tranh lên tường (D-037). */
export function HouseScreen({ focus }: { focus?: ThemeId }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const levels = useAppStore((s) => s.progress.levels);
  const settings = useAppStore((s) => s.settings);
  const justUnlocked = useAppStore((s) => s.justUnlockedTheme);
  const hung = hungLevels(settings, levels);

  const [view, setView] = useState({ w: 0, h: 0 });
  const [room, setRoom] = useState<ThemeId | null>(focus ?? null);
  const [letter, setLetter] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const zoom = useRef({ k: 1, tx: 0, ty: 0 });
  const [aK] = useState(() => new Animated.Value(1));
  const [aX] = useState(() => new Animated.Value(0));
  const [aY] = useState(() => new Animated.Value(0));
  const [pulse] = useState(() => new Animated.Value(1));
  const areaRef = useRef<HostInstance>(null);
  const areaPos = useRef({ x: 0, y: 0 });
  const zoomedOnce = useRef(false);

  const base = view.w > 0 ? Math.min(view.w / ART_W, view.h / ART_H) : 0;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    const theme = justUnlocked ? THEMES.find((th) => th.id === justUnlocked) : undefined;
    const audio = getServices().audio;
    audio.playMusic(room ?? (theme ? theme.id : 'menu'));
    if (theme && !room) audio.playSfx('unlock');
    if (!justUnlocked) return;
    const id = setTimeout(() => useAppStore.getState().setJustUnlockedTheme(null), 2500);
    return () => clearTimeout(id);
  }, [justUnlocked, room]);

  const animate = useCallback(
    (to: { k: number; tx: number; ty: number }, instant = false) => {
      zoom.current = to;
      const conf = (v: Animated.Value, n: number) =>
        instant
          ? Animated.timing(v, { toValue: n, duration: 0, useNativeDriver: true })
          : Animated.timing(v, { toValue: n, duration: 420, useNativeDriver: true });
      Animated.parallel([conf(aK, to.k), conf(aX, to.tx), conf(aY, to.ty)]).start();
    },
    [aK, aX, aY],
  );

  // Phóng to / thu nhỏ theo phòng đang chọn (kể cả khi mở thẳng vào một phòng).
  useEffect(() => {
    if (!base) return;
    if (room) animate(zoomFor(HOUSE_ROOMS[room].box, base, view.w, view.h), !zoomedOnce.current);
    else animate({ k: 1, tx: 0, ty: 0 });
    zoomedOnce.current = true;
  }, [room, base, view.w, view.h, animate]);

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

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setView({ w: width, h: height });
    areaRef.current?.measureInWindow?.((x: number, y: number) => {
      areaPos.current = { x, y };
    });
  };

  const roomLevels = (id: ThemeId) => levelsOfTheme(id);
  const unlockedTheme = (id: ThemeId) => {
    const th = getTheme(id);
    return !!th && isThemeUnlocked(th.order, LEVELS_PER_THEME, levels, DEBUG_UNLOCK_ALL);
  };
  const hungIn = (id: ThemeId) => roomLevels(id).filter((l) => hung.has(l.id)).length;

  const openRoom = (id: ThemeId) => {
    if (!unlockedTheme(id)) {
      const idx = ORDER.indexOf(id);
      const prev = idx > 0 ? ORDER[idx - 1] : undefined;
      setHint(prev ? t('house.lockedHint', { name: roomName(prev, lang) }) : t('house.locked'));
      return;
    }
    setRoom(id);
  };

  const hang = (level: LevelConfig) => {
    const store = useAppStore.getState();
    const next = withHung(store.settings, store.progress.levels, level.id);
    store.updateSettings({ hung: next });
    getServices().audio.playSfx('snap');
    const th = level.themeId;
    const nowHung = roomLevels(th).filter((l) => next.includes(l.id)).length;
    if (nowHung === LEVELS_PER_THEME) {
      getServices().audio.playSfx('win');
      const key = letterKeyOf(th);
      const read = store.settings.lettersRead ?? [];
      if (!read.includes(key)) store.updateSettings({ lettersRead: [...read, key] });
      setTimeout(() => setLetter(key), 500);
    }
  };

  // Toạ độ tâm khung tranh trên màn hình (theo phép phóng to hiện tại), để thả tranh.
  const slotOnScreen = (id: ThemeId, i: number) => {
    const [sx, sy] = HOUSE_ROOMS[id].slots[i];
    const { k, tx, ty } = zoom.current;
    const dx = sx * base - (ART_W * base) / 2;
    const dy = sy * base - (ART_H * base) / 2;
    return {
      x: areaPos.current.x + view.w / 2 + dx * k + tx,
      y: areaPos.current.y + view.h / 2 + dy * k + ty,
      r: HOUSE_ROOMS[id].fw * base * zoom.current.k,
    };
  };

  const shape = room ? HOUSE_ROOMS[room] : null;
  const theme = room ? getTheme(room) : undefined;
  const lvls = room ? roomLevels(room) : [];
  const pending = lvls.filter((l) => levels[String(l.id)]?.completed && !hung.has(l.id));
  const lit = room ? hungIn(room) === LEVELS_PER_THEME : false;
  const next = lvls.find(
    (l) => !levels[String(l.id)]?.completed && isLevelUnlocked(l.id, levels, DEBUG_UNLOCK_ALL),
  );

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
              : t('house.subtitle')}
          </Text>
        </View>
        <Text style={styles.count} testID="house-count">
          {t('house.count', { count: hung.size, total: TOTAL_ITEMS })}
        </Text>
      </View>

      <View style={styles.area} ref={areaRef} onLayout={onLayout} testID="house-area">
        {base > 0 ? (
          <Animated.View
            style={[
              { width: ART_W * base, height: ART_H * base },
              { transform: [{ translateX: aX }, { translateY: aY }, { scale: aK }] },
            ]}>
            <Image
              source={ART}
              style={StyleSheet.absoluteFill}
              contentFit="fill"
              accessible={false}
            />
            {ORDER.map((id) => (
              <RoomLayer
                key={id}
                id={id}
                shape={HOUSE_ROOMS[id]}
                base={base}
                zoomed={room}
                unlocked={unlockedTheme(id)}
                hungSet={hung}
                levels={roomLevels(id)}
                pulse={pulse}
                fresh={id === justUnlocked}
                onOpen={() => openRoom(id)}
                onPlay={(l) => router.push(`/play/${l.id}`)}
                onHang={hang}
              />
            ))}
          </Animated.View>
        ) : null}
        {hint ? (
          <Text style={styles.hint} accessibilityLiveRegion="polite">
            {hint}
          </Text>
        ) : null}
      </View>

      {room && shape ? (
        <View style={styles.panel} testID="room-panel">
          {pending.length > 0 ? (
            <>
              <Text style={styles.panelText}>{t('room.dragHint')}</Text>
              <View style={styles.trayRow}>
                {pending.map((l) => (
                  <DragPicture
                    key={l.id}
                    level={l}
                    onDrop={(x, y) => {
                      const i = lvls.findIndex((v) => v.id === l.id);
                      const s = slotOnScreen(room, i);
                      if (Math.abs(x - s.x) < s.r + 36 && Math.abs(y - s.y) < s.r + 44) hang(l);
                      else setHint(t('room.dropMiss'));
                    }}
                  />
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
              <MenuButton
                label={t('bag.short', { count: collectedCount(levels), total: TOTAL_ITEMS })}
                onPress={() => router.push('/bag')}
                testID="btn-bag"
              />
            </View>
          </View>
        </View>
      ) : null}
      {letter ? <LetterDialog letterKey={letter} onClose={() => setLetter(null)} /> : null}
    </SafeAreaView>
  );
}

function RoomLayer({
  id,
  shape,
  base,
  zoomed,
  unlocked,
  hungSet,
  levels,
  pulse,
  fresh,
  onOpen,
  onPlay,
  onHang,
}: {
  id: ThemeId;
  shape: RoomShape;
  base: number;
  zoomed: ThemeId | null;
  unlocked: boolean;
  hungSet: Set<number>;
  levels: LevelConfig[];
  pulse: Animated.Value;
  fresh: boolean;
  onOpen: () => void;
  onPlay: (l: LevelConfig) => void;
  onHang: (l: LevelConfig) => void;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const progress = useAppStore((s) => s.progress.levels);
  const [x, y, w, h] = shape.box;
  const P = (v: number) => v * base;
  const count = levels.filter((l) => hungSet.has(l.id)).length;
  const lit = count === LEVELS_PER_THEME;
  const current = unlocked && !lit;
  const isZoomed = zoomed === id;
  const name = roomName(id, lang);
  const status = lit
    ? t('house.lit')
    : current
      ? t('house.current', { n: count + 1 })
      : t('house.locked');

  return (
    <>
      {lit ? (
        <>
          <View
            pointerEvents="none"
            style={[
              styles.abs,
              { left: P(x), top: P(y), width: P(w), height: P(h), backgroundColor: C.warm },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.abs,
              styles.glow,
              {
                left: P(x + w / 2 - 26),
                top: P(y - 8),
                width: P(52),
                height: P(52),
                borderRadius: P(26),
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.abs,
              styles.bulb,
              {
                left: P(x + w / 2 - 3),
                top: P(y + 6),
                width: P(6),
                height: P(6),
                borderRadius: P(3),
              },
            ]}
          />
        </>
      ) : null}

      {shape.slots.map(([sx, sy], i) => {
        const level = levels[i];
        if (!level) return null;
        const fw = P(shape.fw);
        const fh = (fw * 4) / 3;
        const done = !!progress[String(level.id)]?.completed;
        const isHung = hungSet.has(level.id);
        const open = isLevelUnlocked(level.id, progress, DEBUG_UNLOCK_ALL);
        const waiting = done && !isHung;
        const pos = { left: P(sx) - fw / 2, top: P(sy) - fh / 2, width: fw, height: fh };
        const a11y = `${open ? level.title[lang] : t('room.frame', { n: i + 1 })}`;
        if (isHung)
          return (
            <Pressable
              key={level.id}
              accessibilityRole="button"
              accessibilityLabel={a11y}
              disabled={!isZoomed}
              onPress={() => onPlay(level)}
              testID={`level-${level.id}`}
              style={[styles.abs, styles.framed, pos, { padding: Math.max(1, fw * 0.1) }]}>
              <Image source={levelImage(level)} style={styles.photo} contentFit="cover" />
            </Pressable>
          );
        return (
          <Pressable
            key={level.id}
            accessibilityRole="button"
            accessibilityLabel={a11y}
            accessibilityState={{ disabled: !open }}
            disabled={!isZoomed || !open}
            onPress={() => (waiting ? onHang(level) : onPlay(level))}
            testID={`level-${level.id}`}
            style={[styles.abs, pos]}>
            {waiting && isZoomed ? (
              <Animated.View style={[StyleSheet.absoluteFill, styles.target, { opacity: pulse }]} />
            ) : (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  styles.emptyFrame,
                  open && isZoomed && styles.nextFrame,
                ]}
              />
            )}
          </Pressable>
        );
      })}

      {!unlocked ? <Dim id={id} shape={shape} base={base} /> : null}
      {current && !isZoomed ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.abs,
            styles.outline,
            { left: P(x + 1), top: P(y + 1), width: P(w - 2), height: P(h - 2), opacity: pulse },
          ]}
        />
      ) : null}

      {!zoomed ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}, ${status}`}
          accessibilityState={{ disabled: !unlocked }}
          onPress={onOpen}
          testID={`theme-${id}`}
          style={[styles.abs, { left: P(x), top: P(y), width: P(w), height: P(h) }]}>
          <View
            style={[
              styles.labelBox,
              { left: P(shape.label[0] - x) - 60, top: P(shape.label[1] - y) - 9 },
            ]}>
            <Text numberOfLines={1} style={[styles.label, !unlocked && styles.labelLocked]}>
              {!unlocked ? `🔒 ${name}` : fresh ? `${name} · ${t('house.unlocked')}` : name}
            </Text>
          </View>
        </Pressable>
      ) : null}
    </>
  );
}

function Dim({ id, shape, base }: { id: ThemeId; shape: RoomShape; base: number }) {
  const P = (v: number) => v * base;
  const [x, y, w, h] = shape.box;
  if (shape.kind === 'attic')
    return (
      <View
        pointerEvents="none"
        style={[
          styles.abs,
          styles.tri,
          {
            left: P(x),
            top: P(y),
            borderLeftWidth: P(w / 2),
            borderRightWidth: P(w / 2),
            borderBottomWidth: P(h),
            borderBottomColor: C.dim,
          },
        ]}
      />
    );
  if (shape.kind === 'greenhouse')
    return (
      <>
        <View
          pointerEvents="none"
          style={[
            styles.abs,
            styles.tri,
            {
              left: P(x),
              top: P(y),
              borderLeftWidth: P(w / 2),
              borderRightWidth: P(w / 2),
              borderBottomWidth: P(30),
              borderBottomColor: C.dim,
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.abs,
            { left: P(x), top: P(y + 30), width: P(w), height: P(h - 30), backgroundColor: C.dim },
          ]}
        />
      </>
    );
  if (id === 'aurora')
    return (
      <View
        pointerEvents="none"
        style={[
          styles.abs,
          { left: P(300), top: P(118), width: P(84), height: P(23), backgroundColor: C.dim },
        ]}
      />
    );
  return (
    <View
      pointerEvents="none"
      style={[
        styles.abs,
        { left: P(x), top: P(y), width: P(w), height: P(h), backgroundColor: C.dim },
      ]}
    />
  );
}

/** Tranh vừa ghép trong khay: kéo lên tường để treo, chạm để treo luôn. */
function DragPicture({
  level,
  onDrop,
}: {
  level: LevelConfig;
  onDrop: (x: number, y: number) => void;
}) {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'vi';
  const [pos] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [dragging, setDragging] = useState(false);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => setDragging(true),
        onPanResponderMove: Animated.event([null, { dx: pos.x, dy: pos.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (e) => {
          setDragging(false);
          Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
          onDrop(e.nativeEvent.pageX, e.nativeEvent.pageY);
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          Animated.spring(pos, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
        },
      }),
    [onDrop, pos],
  );
  return (
    <Animated.View
      {...responder.panHandlers}
      accessible
      accessibilityLabel={level.title[lang]}
      testID={`drag-${level.id}`}
      style={[
        styles.drag,
        dragging && styles.dragging,
        { transform: pos.getTranslateTransform() },
      ]}>
      <Image source={levelImage(level)} style={styles.photo} contentFit="cover" />
    </Animated.View>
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
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  abs: { position: 'absolute' },
  glow: { backgroundColor: '#FFE8A0', opacity: 0.22 },
  bulb: { backgroundColor: '#FFF3B0' },
  framed: { backgroundColor: C.wood, borderRadius: 1 },
  photo: { width: '100%', height: '100%' },
  emptyFrame: {
    borderWidth: 0.8,
    borderStyle: 'dashed',
    borderColor: 'rgba(59,38,23,0.7)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 1,
  },
  nextFrame: { borderColor: C.lamp, backgroundColor: 'rgba(251,246,234,0.45)' },
  target: {
    backgroundColor: 'rgba(255,243,176,0.85)',
    borderWidth: 1.2,
    borderColor: C.lamp,
    borderRadius: 1,
  },
  outline: { borderWidth: 2.5, borderColor: C.lamp },
  tri: { width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  labelBox: { position: 'absolute', width: 120, alignItems: 'center' },
  label: {
    fontSize: 10,
    fontWeight: '800',
    color: C.text,
    backgroundColor: 'rgba(251,246,234,0.9)',
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  labelLocked: { color: C.muted, backgroundColor: 'rgba(8,16,28,0.85)' },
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
  drag: {
    width: 54,
    height: 72,
    borderWidth: 4,
    borderColor: C.wood,
    borderRadius: 3,
    backgroundColor: '#000',
    zIndex: 10,
  },
  dragging: { elevation: 8, opacity: 0.95 },
});
