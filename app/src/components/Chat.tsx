import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import type { Mood } from '../data/dialogs';
import { colors, fonts, fontSize, hand, space } from '../theme';
import Assistant from './Assistant';
import { Body } from './kit';

// 새로 주고받은 말만 아래에서 올라온다
const Row = ({ fresh, style, children }: { fresh: boolean; style: object; children: ReactNode }) => (
  <Animated.View style={style} entering={fresh ? FadeInDown.duration(260) : undefined}>
    {children}
  </Animated.View>
);

export const Mine = ({ text, target, fresh = false }: { text: string; target?: string; fresh?: boolean }) => (
  <Row fresh={fresh} style={styles.mine}>
    {target && <Text style={styles.target}>{target}</Text>}
    <Body style={styles.mineText}>{text}</Body>
  </Row>
);

type TheirsProps = { text: string; mood?: Mood; fresh?: boolean; away?: boolean; children?: ReactNode };

// away면 캐릭터가 다른 자리에 있어 얼굴 자리를 비워 둔다
const Face = ({ mood, away }: { mood: Mood; away: boolean }) => (
  <View style={away && styles.away}>
    <Assistant mood={mood} face />
  </View>
);

// 말풍선 아래의 카드와 버튼은 children으로 넣는다
export const Theirs = ({ text, mood = 'smile', fresh = false, away = false, children }: TheirsProps) => (
  <Row fresh={fresh} style={styles.row}>
    <Face mood={mood} away={away} />
    <View style={styles.column}>
      <View style={styles.theirs}>
        <Body>{text}</Body>
      </View>
      {children}
    </View>
  </Row>
);

const STEP_MS = 160;

function Dot({ at }: { at: number }) {
  const up = useSharedValue(0);
  useEffect(() => {
    const beat = withSequence(withTiming(1, { duration: 260 }), withTiming(0, { duration: 260 }), withDelay(STEP_MS * 2, withTiming(0, { duration: 0 })));
    up.value = withDelay(at * STEP_MS, withRepeat(beat, -1));
  }, [at, up]);
  const moving = useAnimatedStyle(() => ({ opacity: 0.35 + up.value * 0.65, transform: [{ translateY: -4 * up.value }] }));
  return <Animated.View style={[styles.dot, moving]} />;
}

export const Waiting = ({ away = false }: { away?: boolean }) => (
  <Row fresh style={styles.row}>
    <Face mood="think" away={away} />
    <View style={[styles.theirs, styles.dots]} accessible accessibilityLabel="답을 쓰고 있어요">
      {[0, 1, 2].map((at) => (
        <Dot key={at} at={at} />
      ))}
    </View>
  </Row>
);

const styles = StyleSheet.create({
  mine: {
    alignSelf: 'flex-end',
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...hand.button,
    borderBottomRightRadius: space.xs,
    backgroundColor: colors.text,
  },
  mineText: { color: colors.bg },
  target: { color: colors.line, fontFamily: fonts.regular, fontSize: fontSize.small },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  away: { opacity: 0 },
  column: { flex: 1, gap: space.sm },
  theirs: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...hand.button,
    borderTopLeftRadius: space.xs,
    backgroundColor: colors.surface,
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 43 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.sub },
});
