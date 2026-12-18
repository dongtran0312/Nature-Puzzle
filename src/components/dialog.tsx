import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '@/core/theme';

type Props = {
  title: string;
  message?: string;
  children?: ReactNode;
  /** Nền che mờ (true khi tạm dừng để không nhìn trộm bảng). */
  opaque?: boolean;
  testID?: string;
};

/** Hộp thoại phủ toàn màn hình (không dùng Modal để giữ cử chỉ & back trong tầm kiểm soát). */
export function Dialog({ title, message, children, opaque, testID }: Props) {
  return (
    <View
      style={[styles.backdrop, opaque && styles.opaque]}
      testID={testID}
      accessibilityViewIsModal>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}
        <View style={styles.actions}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    zIndex: 20,
  },
  opaque: { backgroundColor: 'rgba(28, 42, 30, 0.97)' },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { ...typography.heading, color: colors.text, textAlign: 'center' },
  message: { ...typography.body, color: colors.textMuted, textAlign: 'center' },
  actions: { gap: spacing.sm, marginTop: spacing.xs },
});
