import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, disabledOpacity, fonts, fontSize, size, space } from '../../theme';

export const ICON_SIZE = 22;
export const ITEM_WIDTH = 68;

type Props = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
};

export default function ToolItem({ label, selected = false, disabled = false, onPress, children }: Props) {
  return (
    <Pressable
      style={({ pressed }) => [styles.item, (disabled || pressed) && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
    >
      <View style={[styles.circle, selected && styles.selected]}>{children}</View>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: { width: ITEM_WIDTH, alignItems: 'center', gap: space.xs },
  circle: {
    width: size.hit,
    height: size.hit,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: size.hit / 2,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.high,
  },
  selected: { borderColor: colors.text },
  dim: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small },
});
