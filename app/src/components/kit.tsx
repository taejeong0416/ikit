import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { toDisplayText } from '../text/wordJoiner';
import { colors, fonts, fontSize, hand, outline, size, space } from '../theme';
import { MarkedText } from './Marker';

// 탭 화면. 위에 작은 이름, 그 아래에 이 화면이 하려는 말을 크게 적는다
export function TabScreen(props: { name: string; headline: ReactNode; example?: boolean; children: ReactNode }) {
  const { name, headline, example = false, children } = props;
  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.body}>
      <View style={styles.top}>
        <Text style={kit.sub}>{name}</Text>
        {example && <Text style={kit.sub}>예시 화면</Text>}
      </View>
      {typeof headline === 'string' ? (
        <MarkedText style={styles.headline}>{headline}</MarkedText>
      ) : (
        headline
      )}
      {children}
    </ScrollView>
  );
}

export const Section = ({ children }: { children: ReactNode }) => <Text style={styles.section}>{children}</Text>;

// 브랜드 이름의 첫 글자
export const Mark = ({ children }: { children: ReactNode }) => (
  <View style={styles.mark}>
    <Text style={styles.markText}>{children}</Text>
  </View>
);

type RowProps = { mark: string; cover?: string; title: string; sub: string; right?: string; onPress: () => void };

export function Row(props: RowProps) {
  const { mark, cover, title, sub, right, onPress } = props;
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {cover ? (
        <Image source={{ uri: cover }} style={styles.cover} resizeMethod="resize" />
      ) : (
        <Mark>{mark}</Mark>
      )}
      <View style={styles.fill}>
        <Text style={kit.strong}>{title}</Text>
        <Text style={kit.sub}>{sub}</Text>
      </View>
      {right && <Text style={kit.strong}>{right}</Text>}
    </Pressable>
  );
}

// 여러 줄 글. 어절 중간에서 줄을 바꾸지 않는다
export const Body = ({ style, children }: { style?: StyleProp<TextStyle>; children: string }) => (
  <Text style={[kit.text, style]} accessibilityLabel={children}>
    {toDisplayText(children)}
  </Text>
);

// 받은 말은 왼쪽에, 내가 보낼 답장은 오른쪽에 둔다
export function Bubble({ mine = false, children }: { mine?: boolean; children: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Body>{children}</Body>
    </View>
  );
}

export function Dot({ tone, children }: { tone: 'accent' | 'warn' | 'plain'; children: ReactNode }) {
  return (
    <View style={styles.dotRow}>
      <View style={[styles.dot, styles[tone]]} />
      <Text style={styles.dotText}>{children}</Text>
    </View>
  );
}

export const kit = StyleSheet.create({
  strong: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23 },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  right: { alignSelf: 'flex-end' },
  card: { ...outline, ...hand.card, backgroundColor: colors.bg },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { paddingHorizontal: space.page, paddingBottom: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: size.topBar },
  headline: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.display, lineHeight: 38 },
  section: {
    marginTop: space.xl,
    marginBottom: space.xs,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: fontSize.large,
    lineHeight: 26,
  },
  mark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...hand.small,
    backgroundColor: colors.raised,
  },
  cover: { width: 44, height: 60, ...hand.small },
  markText: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.large },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68 },
  pressed: { opacity: 0.6 },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, ...hand.button },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: space.xs, backgroundColor: colors.surface },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: space.xs, ...outline },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  accent: { backgroundColor: colors.accent },
  warn: { backgroundColor: colors.warn },
  plain: { backgroundColor: colors.text },
  dotText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
});
