import { ScrollView, StyleSheet, Text } from 'react-native';

import { colors, fonts, fontSize, hand, size, space } from '../theme';
import Press from './Press';

type Props = { items: { text: string; chosen?: boolean }[]; onPress: (text: string) => void };

const HEIGHT = 36;

// 이어서 할 만한 말. 한 줄로 두고 넘치면 화면 끝까지 민다
const Hints = ({ items, onPress }: Props) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    keyboardShouldPersistTaps="handled"
    style={styles.root}
    contentContainerStyle={styles.row}
  >
    {items.map(({ text, chosen = false }) => (
      <Press
        key={text}
        style={[styles.hint, chosen && styles.chosen]}
        onPress={() => onPress(text)}
        hitSlop={{ top: (size.hit - HEIGHT) / 2, bottom: (size.hit - HEIGHT) / 2 }}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
      >
        <Text style={[styles.text, chosen && styles.chosenText]}>{text}</Text>
      </Press>
    ))}
  </ScrollView>
);

export default Hints;

const styles = StyleSheet.create({
  root: { flexGrow: 0 },
  // 위아래를 비워 누르는 영역이 48이 되게 한다
  row: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: (size.hit - HEIGHT) / 2 },
  hint: { height: HEIGHT, justifyContent: 'center', paddingHorizontal: space.md, ...hand.small, backgroundColor: colors.raised },
  chosen: { backgroundColor: colors.text },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  chosenText: { color: colors.bg },
});
