import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, disabledOpacity, fonts, fontSize, radius, space } from '../../theme';

export const ICON_SIZE = 24;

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
      style={[styles.item, selected && styles.selected, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
    >
      {children}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    width: 62,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.text },
  disabled: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small },
});
