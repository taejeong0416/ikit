import { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { dayTitle, fit, monthCells, WEEKDAYS } from '../data/calendar';
import type { PlanKind } from '../data/plans';
import { colors, fonts, fontSize, hand, hitArea, size, space } from '../theme';
import Button from './Button';
import { kit } from './kit';
import { Ring } from './Marker';

export type DayLabel = { key: string; text: string; spoken: string; kind: PlanKind | null };

export const kindColor = (kind: PlanKind | null) =>
  kind === '답장' ? colors.accent : kind === '게시' ? colors.text : colors.raised;

type Props = {
  // 보이는 달에 든 아무 날짜
  month: Date;
  selected: Date;
  // 한 칸에 적는 일정의 줄 수
  lines?: number;
  labelsOn?: (date: Date) => DayLabel[];
  onMonth: (month: Date) => void;
  onSelect: (date: Date) => void;
};

// 이만큼 밀면 달이 바뀐다
const SWIPE = 56;

export default function MonthView(props: Props) {
  const { month, onMonth } = props;
  const now = new Date();
  // 새 달이 들어오는 쪽
  const [side, setSide] = useState(0);
  const [year, index] = [month.getFullYear(), month.getMonth()];
  const away = (year - now.getFullYear()) * 12 + index - now.getMonth();
  const move = (step: number) => {
    setSide(Math.sign(step));
    onMonth(new Date(year, index + step, 1));
  };
  return (
    <>
      <View style={styles.head}>
        <Pressable style={hitArea} onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel="이전 달">
          <ChevronLeft size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.name} maxFontSizeMultiplier={1.4}>
          {`${year === now.getFullYear() ? '' : `${year}년 `}${index + 1}월`}
        </Text>
        {away !== 0 && (
          <Button small kind="secondary" label="오늘" accessibilityLabel="오늘로 돌아가기" onPress={() => move(-away)} />
        )}
        <Pressable style={hitArea} onPress={() => move(1)} accessibilityRole="button" accessibilityLabel="다음 달">
          <ChevronRight size={24} color={colors.text} />
        </Pressable>
      </View>
      <Grid key={`${year}-${index}`} {...props} side={side} onMove={move} />
    </>
  );
}

type GridProps = Omit<Props, 'onMonth'> & { side: number; onMove: (step: number) => void };

function Grid({ month, selected, lines = 0, labelsOn, onSelect, side, onMove }: GridProps) {
  const now = new Date();
  const x = useSharedValue(side * SWIPE);
  const latest = useRef(onMove);
  useEffect(() => {
    latest.current = onMove;
  });
  useEffect(() => {
    x.set(withTiming(0, { duration: 180 }));
  }, [x]);
  const pan = useRef(
    PanResponder.create({
      // 위아래로 넘기는 손짓은 화면에 맡긴다
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx }) => x.set(dx),
      onPanResponderRelease: (_, { dx }) => {
        if (Math.abs(dx) > SWIPE) latest.current(dx < 0 ? 1 : -1);
        else x.set(withTiming(0, { duration: 180 }));
      },
      onPanResponderTerminate: () => x.set(withTiming(0, { duration: 180 })),
    }),
  ).current;
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Animated.View style={[styles.grid, moved]} {...pan.panHandlers}>
      {WEEKDAYS.map((day) => (
        <Text key={day} style={[kit.sub, styles.weekday]} maxFontSizeMultiplier={1.4}>
          {day}
        </Text>
      ))}
      {monthCells(month.getFullYear(), month.getMonth()).map((day, i) => {
        if (day === null) return <View key={i} style={styles.cell} />;
        const date = new Date(month.getFullYear(), month.getMonth(), day);
        const today = date.toDateString() === now.toDateString();
        const on = date.toDateString() === selected.toDateString();
        const labels = labelsOn?.(date) ?? [];
        const { shown, more } = fit(labels, lines);
        return (
          <Pressable
            key={i}
            style={styles.cell}
            onPress={() => onSelect(date)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={[dayTitle(date), ...(today ? ['오늘'] : []), ...labels.map(({ spoken }) => spoken)].join(', ')}
          >
            {/* 바탕색을 나중에 넣으면 안드로이드가 모서리를 둥글게 그리지 않아 새로 그린다 */}
            <View key={on ? 'on' : 'off'} style={[styles.day, on && styles.dayOn, on && today && styles.todayOn]}>
              {today && !on && <Ring />}
              <Text
                style={[kit.strong, date < now && !today && styles.past, on && styles.onDark]}
                maxFontSizeMultiplier={1.2}
              >
                {day}
              </Text>
            </View>
            {shown.map(({ key, text, kind }) => (
              <View key={key} style={[styles.label, { backgroundColor: kindColor(kind) }]}>
                <Text
                  style={[styles.labelText, (kind === '답장' || kind === '게시') && styles.onDark]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                >
                  {text}
                </Text>
              </View>
            ))}
            {more > 0 && (
              <View style={styles.label}>
                <Text style={styles.labelText} maxFontSizeMultiplier={1}>{`+${more}`}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -space.md },
  name: { flex: 1, color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.title, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.md },
  weekday: { width: `${100 / 7}%`, textAlign: 'center' },
  cell: { width: `${100 / 7}%`, minHeight: size.hit, paddingHorizontal: 1, paddingBottom: space.xs },
  day: { width: 32, height: 28, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', ...hand.small },
  dayOn: { backgroundColor: colors.text },
  todayOn: { backgroundColor: colors.accent },
  past: { color: colors.sub, fontFamily: fonts.regular },
  onDark: { color: colors.bg },
  label: { height: 20, justifyContent: 'center', marginTop: 2, borderRadius: 6 },
  labelText: { color: colors.text, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: -0.8, textAlign: 'center' },
});
