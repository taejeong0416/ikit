import { Pressable, StyleSheet } from 'react-native';
import { ArrowUp } from 'lucide-react-native';

import { colors, hand, outline, size, space } from '../theme';

// 탭 아래에 두는 입력창. 누르면 비서와의 대화가 열린다
export default function AskBar({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="비서에게 말하기"
    >
      <ArrowUp size={22} color={colors.sub} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: size.cta,
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginHorizontal: space.lg,
    marginTop: space.sm,
    marginBottom: space.xs,
    paddingHorizontal: space.lg,
    ...outline,
    ...hand.button,
  },
  pressed: { opacity: 0.6 },
});
