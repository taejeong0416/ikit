import { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, size, space } from '../../theme';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  // 이 값 근처에서는 딱 맞춘다
  rest?: number;
  format: (value: number) => string;
  onStart: () => void;
  onChange: (value: number) => void;
  onEnd: () => void;
};

const KNOB = 24;
const SNAP_DP = 8;
// 0에서 끌 때 화면 끝의 뒤로 가기 쓸기에 걸리지 않는 거리
const EDGE = 36;
// 화면 읽기에서 한 번에 바꾸는 정도
const STEP = 0.05;

export default function Slider(props: Props) {
  const { label, value, min, max, rest = min, format } = props;
  const [width, setWidth] = useState(0);
  const latest = useRef({ ...props, rest, width });
  useEffect(() => {
    latest.current = { ...props, rest, width };
  });
  const grabbed = useRef(0);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        grabbed.current = e.nativeEvent.locationX - KNOB / 2;
        latest.current.onStart();
      },
      onPanResponderMove: (_, { dx }) => {
        const { width: track, min: low, max: high, rest: still, onChange } = latest.current;
        const restAt = ((still - low) / (high - low)) * track;
        const x = Math.min(Math.max(grabbed.current + dx, 0), track);
        onChange(Math.abs(x - restAt) < SNAP_DP ? still : low + (x / track) * (high - low));
      },
      onPanResponderRelease: () => latest.current.onEnd(),
      onPanResponderTerminate: () => latest.current.onEnd(),
    }),
  ).current;

  const at = (v: number) => ((v - min) / (max - min)) * width;
  const left = Math.min(at(value), at(rest));
  const nudge = (direction: number) => {
    props.onStart();
    props.onChange(Math.min(max, Math.max(min, value + direction * STEP * (max - min))));
    props.onEnd();
  };

  return (
    <View style={styles.row}>
      <View
        {...pan.panHandlers}
        style={styles.touch}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <View style={styles.track} pointerEvents="none" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <View style={[styles.filled, { left, width: Math.abs(at(value) - at(rest)) }]} />
          <View style={[styles.knob, { left: at(value) - KNOB / 2 }]} />
        </View>
      </View>
      <Text style={styles.value}>{format(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', height: size.hit, paddingLeft: EDGE, paddingRight: space.lg, gap: space.md },
  touch: { flex: 1, height: size.hit, justifyContent: 'center', paddingHorizontal: KNOB / 2 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.line },
  filled: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.text },
  knob: {
    position: 'absolute',
    top: (4 - KNOB) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.text,
  },
  value: {
    width: 52,
    textAlign: 'right',
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
    fontVariant: ['tabular-nums'],
  },
});
