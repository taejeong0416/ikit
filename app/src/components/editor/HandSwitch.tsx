import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MessageSquare, Pencil } from 'lucide-react-native';

import { colors, fonts, fontSize, hand, size, space } from '../../theme';

export type Hand = 'direct' | 'chat';

const HANDS = [
  { value: 'direct', label: '직접 편집', icon: Pencil },
  { value: 'chat', label: '채팅', icon: MessageSquare },
] as const;

// 같은 자리를 번갈아 쓰는 두 편집 방식
export default function HandSwitch({ value, onChange }: { value: Hand; onChange: (hand: Hand) => void }) {
  return (
    <View style={styles.root} accessibilityRole="tablist">
      {HANDS.map(({ value: one, label, icon: Icon }) => {
        const on = one === value;
        const color = on ? colors.bg : colors.text;
        return (
          <Pressable
            key={one}
            style={[styles.half, on && styles.on]}
            onPress={() => onChange(one)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Icon size={18} color={color} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    marginHorizontal: space.lg,
    marginVertical: space.sm,
    padding: space.xs,
    ...hand.button,
    backgroundColor: colors.raised,
  },
  half: {
    flex: 1,
    height: size.hit,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    ...hand.small,
  },
  on: { backgroundColor: colors.text },
  label: { fontFamily: fonts.semibold, fontSize: fontSize.body },
});
