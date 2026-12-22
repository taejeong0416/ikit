import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts, fontSize, hand, outline, size, space } from '../theme';

// 탭 아래에 두는 입력창. 누르면 비서와의 대화가 열린다
export default function AskBar({ hint, onPress }: { hint: string; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="비서에게 말하기"
    >
      <Text style={styles.hint} numberOfLines={1}>
        {hint}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: size.cta,
    justifyContent: 'center',
    marginHorizontal: space.lg,
    marginTop: space.sm,
    marginBottom: space.xs,
    paddingHorizontal: space.lg,
    ...outline,
    ...hand.button,
  },
  hint: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  pressed: { opacity: 0.6 },
});
