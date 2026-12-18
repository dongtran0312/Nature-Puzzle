import { Pressable, StyleSheet, Text, type GestureResponderEvent } from 'react-native';

import { colors, MIN_TOUCH, radius } from '@/core/theme';

type Props = {
  label: string;
  /** Ký hiệu hiển thị (chữ/emoji đơn giản, không cần font icon). */
  glyph: string;
  onPress?: (e: GestureResponderEvent) => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  disabled?: boolean;
  dim?: boolean;
  badge?: string;
  testID?: string;
};

export function IconButton({
  label,
  glyph,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  dim,
  badge,
  testID,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={6}
      testID={testID}
      style={({ pressed }) => [
        styles.btn,
        pressed && styles.pressed,
        (disabled || dim) && styles.dim,
      ]}>
      <Text style={styles.glyph}>{glyph}</Text>
      {badge ? <Text style={styles.badge}>{badge}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    flexDirection: 'row',
    gap: 4,
  },
  pressed: { backgroundColor: colors.surfaceMuted },
  dim: { opacity: 0.45 },
  glyph: { fontSize: 22, color: colors.text },
  badge: { fontSize: 14, fontWeight: '700', color: colors.text },
});
