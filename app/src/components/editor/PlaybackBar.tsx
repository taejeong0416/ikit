import { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Pause, Play } from 'lucide-react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Range } from '../../editor/project';
import { formatTime } from '../../editor/timeline';
import { colors, disabledOpacity, fonts, fontSize, hitArea, size, space } from '../../theme';

type Props = {
  // 화면을 그릴 때마다 바뀌는 재생 시각
  clock: SharedValue<number>;
  total: number;
  clips: Range[];
  playing: boolean;
  canPlay: boolean;
  onToggle: () => void;
  onScrubStart: () => void;
  onScrub: (time: number, final: boolean) => void;
};

const KNOB = 14;

// 초가 바뀔 때 글자만 다시 그린다
function Clock({ clock, total }: { clock: SharedValue<number>; total: number }) {
  const [second, setSecond] = useState(() => Math.floor(clock.get()));
  useAnimatedReaction(
    () => Math.floor(clock.value),
    (now, before) => {
      if (now !== before) scheduleOnRN(setSecond, now);
    },
  );
  return <Text style={styles.time}>{`${formatTime(second)} / ${formatTime(total)}`}</Text>;
}

// 컷의 길이만큼 나뉜 재생 막대
export default function PlaybackBar(props: Props) {
  const { clock, total, clips, playing, canPlay, onToggle } = props;
  const [width, setWidth] = useState(0);
  const latest = useRef({ ...props, width });
  useEffect(() => {
    latest.current = { ...props, width };
  });
  const touched = useRef(0);
  const scrub = (x: number, final: boolean) => {
    const now = latest.current;
    if (now.width > 0) now.onScrub(Math.min(now.total, Math.max(0, (x / now.width) * now.total)), final);
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        touched.current = e.nativeEvent.locationX;
        latest.current.onScrubStart();
        scrub(touched.current, false);
      },
      onPanResponderMove: (_, { dx }) => scrub(touched.current + dx, false),
      onPanResponderRelease: (_, { dx }) => scrub(touched.current + dx, true),
      onPanResponderTerminate: (_, { dx }) => scrub(touched.current + dx, true),
    }),
  ).current;

  const played = useAnimatedStyle(() => ({ width: total > 0 ? (clock.value / total) * width : 0 }));
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: (total > 0 ? (clock.value / total) * width : 0) - KNOB / 2 }],
  }));
  const pieces = (color: string) =>
    clips.map(({ id, start, end }) => (
      <View key={id} style={[styles.piece, { flex: end - start, backgroundColor: color }]} />
    ));

  return (
    <View style={styles.bar}>
      <Pressable
        style={[hitArea, !canPlay && styles.disabled]}
        onPress={onToggle}
        disabled={!canPlay}
        accessibilityRole="button"
        accessibilityLabel={playing ? '일시정지' : '재생'}
        accessibilityState={{ disabled: !canPlay }}
      >
        {playing ? (
          <Pause size={22} color={colors.text} fill={colors.text} />
        ) : (
          <Play size={22} color={colors.text} fill={colors.text} />
        )}
      </Pressable>
      <View
        {...pan.panHandlers}
        style={styles.track}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="재생 위치"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          const moved = clock.get() + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
          props.onScrubStart();
          props.onScrub(Math.min(total, Math.max(0, moved)), true);
        }}
      >
        <View style={styles.pieces} pointerEvents="none">
          {pieces(colors.line)}
        </View>
        <Animated.View style={[styles.played, played]} pointerEvents="none">
          <View style={[styles.pieces, { width }]}>{pieces(colors.text)}</View>
        </Animated.View>
        <Animated.View style={[styles.knob, knob]} pointerEvents="none" />
      </View>
      <Clock clock={clock} total={total} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: size.playbar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: space.xs,
    paddingRight: space.lg,
  },
  track: { flex: 1, height: size.hit, justifyContent: 'center' },
  pieces: { flexDirection: 'row', gap: 2, height: 4 },
  piece: { height: 4, borderRadius: 2 },
  played: { position: 'absolute', left: 0, overflow: 'hidden' },
  knob: {
    position: 'absolute',
    left: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: colors.text,
  },
  time: {
    minWidth: 76,
    textAlign: 'right',
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
    fontVariant: ['tabular-nums'],
  },
  disabled: { opacity: disabledOpacity },
});
