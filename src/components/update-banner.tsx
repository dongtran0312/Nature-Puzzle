import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing, typography } from '@/core/theme';

/** Chỉ kiểm tra lại khi quay về app nếu lần trước đã cách ít nhất chừng này. */
const RECHECK_MS = 15_000;
/** Báo "đang dùng bản mới nhất" (một lần mỗi lần mở app) hiện trong chừng này rồi ẩn. */
const UP_TO_DATE_MS = 3_000;
const FIRST_CHECK_DELAY_MS = 8_000;

/** Kiểm tra và tải bản cập nhật OTA; mọi lỗi đều bị nuốt (không làm hỏng việc chơi). */
async function checkAndFetch(): Promise<void> {
  try {
    const r = await Updates.checkForUpdateAsync();
    if (r.isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // useUpdates() tự ghi checkError / downloadError để thanh báo hiển thị.
  }
}

/**
 * Thanh báo tiến trình cập nhật OTA ở đầu màn hình (D-026): đang kiểm tra, đang tải bao nhiêu %,
 * đã tải xong thì có nút Khởi động lại. Không làm gì khi expo-updates tắt (dev, test).
 */
export function UpdateBanner() {
  if (!Updates.isEnabled) return null;
  return <UpdateBannerInner />;
}

function UpdateBannerInner() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const u = Updates.useUpdates();
  const lastCheck = useRef(0);
  const busy = useRef(false);
  const toldUpToDate = useRef(false);
  const [showUpToDate, setShowUpToDate] = useState(false);
  const [dismissedError, setDismissedError] = useState(false);
  const isBusy = u.isChecking || u.isDownloading || u.isUpdatePending;
  useEffect(() => {
    busy.current = isBusy;
  }, [isBusy]);

  // Kiểm tra lúc mở app và mỗi lần quay lại app.
  useEffect(() => {
    const run = () => {
      if (Date.now() - lastCheck.current < RECHECK_MS || busy.current) return;
      lastCheck.current = Date.now();
      setDismissedError(false);
      void checkAndFetch();
    };
    // Lần đầu để bước kiểm tra lúc khởi động của expo-updates chạy xong trước.
    const first = setTimeout(run, FIRST_CHECK_DELAY_MS);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') run();
    });
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, []);

  // Sau một lần kiểm tra không có gì mới: báo ngắn "đang dùng bản mới nhất".
  const checkedAt = u.lastCheckForUpdateTimeSinceRestart?.getTime();
  useEffect(() => {
    if (!checkedAt || u.isChecking || u.isUpdateAvailable || u.checkError) return;
    if (toldUpToDate.current) return;
    toldUpToDate.current = true;
    const on = setTimeout(() => setShowUpToDate(true), 0);
    const off = setTimeout(() => setShowUpToDate(false), UP_TO_DATE_MS);
    return () => {
      clearTimeout(on);
      clearTimeout(off);
    };
  }, [checkedAt, u.isChecking, u.isUpdateAvailable, u.checkError]);

  let text: string | null = null;
  let progress: number | null = null;
  let action: { label: string; onPress: () => void } | null = null;

  if (u.isUpdatePending || u.isRestarting) {
    text = t('updates.ready');
    action = { label: t('updates.restart'), onPress: () => void Updates.reloadAsync() };
  } else if (u.isDownloading) {
    progress = Math.max(0, Math.min(1, u.downloadProgress ?? 0));
    text = t('updates.downloading', { percent: Math.round(progress * 100) });
  } else if ((u.downloadError || u.checkError) && !dismissedError) {
    text = t('updates.failed');
    action = { label: t('common.close'), onPress: () => setDismissedError(true) };
  } else if (u.isChecking) {
    text = t('updates.checking');
  } else if (showUpToDate) {
    text = t('updates.upToDate', { when: runningWhen(i18n.language) });
  }

  if (!text) return null;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { top: insets.top + spacing.xs }]}
      accessibilityLiveRegion="polite"
      testID="update-banner">
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.text}>{text}</Text>
          {action ? (
            <Pressable
              accessibilityRole="button"
              onPress={action.onPress}
              style={({ pressed }) => [styles.btn, pressed && styles.pressed]}
              testID="update-action">
              <Text style={styles.btnText}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
        {progress != null ? (
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Thời điểm đăng của bản cập nhật đang chạy (vd. "21/12 21:13"), hoặc chuỗi rỗng nếu là bản gốc. */
function runningWhen(lang: string): string {
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return '';
  return Updates.createdAt.toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Dòng mô tả bản đang chạy, dùng trong Cài đặt. */
export function useRunningUpdateLabel(): string {
  const { t, i18n } = useTranslation();
  if (!Updates.isEnabled) return t('updates.devBuild');
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return t('updates.embedded');
  return t('updates.running', {
    when: runningWhen(i18n.language),
    channel: Updates.channel ?? '-',
  });
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  card: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: colors.text,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { ...typography.caption, color: colors.onPrimary, flex: 1 },
  btn: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.85 },
  btnText: { ...typography.caption, color: colors.onPrimary, fontWeight: '700' },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
  },
  bar: { height: '100%', backgroundColor: '#8BC34A' },
});
