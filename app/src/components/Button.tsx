import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, disabledOpacity, fonts, fontSize, radius, size, space } from '../theme';

type Props = { label: string; kind?: 'primary' | 'secondary' | 'text'; disabled?: boolean; onPress: () => void };

export default function Button({ label, kind = 'primary', disabled = false, onPress }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.base, styles[kind], (disabled || pressed) && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.label, kind === 'primary' && styles.onPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: size.cta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
  },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.line },
  text: {},
  dim: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  onPrimary: { color: colors.onAccent },
});
