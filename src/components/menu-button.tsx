import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getServices } from '@/services';
import { colors, MIN_TOUCH, radius, spacing, typography } from '@/core/theme';

type Props = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Dòng phụ nhỏ dưới nhãn, vd. "Sắp có". */
  hint?: string;
  variant?: 'primary' | 'secondary';
  testID?: string;
};

export function MenuButton({
  label,
  onPress,
  disabled,
  hint,
  variant = 'secondary',
  testID,
}: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      testID={testID}
      onPress={() => {
        getServices().audio.playSfx('button');
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        pressed && (primary ? styles.primaryPressed : styles.secondaryPressed),
        disabled && styles.disabled,
      ]}>
      <View style={styles.content}>
        <Text style={[styles.label, primary && styles.labelPrimary]}>{label}</Text>
        {hint ? <Text style={[styles.hint, primary && styles.labelPrimary]}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH + 8,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.primary },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryPressed: { backgroundColor: colors.surfaceMuted },
  disabled: { opacity: 0.5 },
  content: { alignItems: 'center' },
  label: { ...typography.button, color: colors.text, textAlign: 'center' },
  labelPrimary: { color: colors.onPrimary },
  hint: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
});
