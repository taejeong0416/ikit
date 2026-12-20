import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, disabledOpacity, fonts, fontSize, radius, size, space } from '../theme';

type Props = {
  label: string;
  kind?: 'primary' | 'secondary' | 'outline' | 'text' | 'white';
  small?: boolean;
  disabled?: boolean;
  // 같은 이름의 버튼이 여럿일 때 무엇의 버튼인지 읽어 주는 이름
  accessibilityLabel?: string;
  onPress: () => void;
};

export default function Button(props: Props) {
  const { label, kind = 'primary', small = false, disabled = false, accessibilityLabel, onPress } = props;
  return (
    <Pressable
      style={({ pressed }) => [styles.base, small && styles.small, styles[kind], (disabled || pressed) && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      hitSlop={small ? (size.hit - SMALL_HEIGHT) / 2 : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.label, small && styles.smallLabel, kind === 'primary' && styles.onPrimary, kind === 'white' && styles.onWhite]}>{label}</Text>
    </Pressable>
  );
}

const SMALL_HEIGHT = 36;

const styles = StyleSheet.create({
  base: {
    height: size.cta,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
  },
  small: { height: SMALL_HEIGHT, paddingHorizontal: space.md },
  primary: { backgroundColor: colors.accent },
  secondary: { backgroundColor: colors.high },
  outline: { borderWidth: 1, borderColor: colors.line },
  text: {},
  // 강조색 카드 위나, 강조색을 이미 쓴 화면의 실행 버튼
  white: { backgroundColor: colors.text },
  dim: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  smallLabel: { fontSize: fontSize.small },
  onPrimary: { color: colors.onAccent },
  onWhite: { color: colors.bg },
});
