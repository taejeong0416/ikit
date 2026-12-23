import { useEffect, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { Span } from '../../editor/silence';
import { clipLength, FRAME_SECONDS, thumbAt, type Clip, type Edge, type Media } from '../../editor/project';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, radius, size, space } from '../../theme';
import Button from '../Button';

const HEIGHT = 64;
const HANDLE = 16;
// 화면 끝에서 시작하는 뒤로 가기 제스처와 손잡이가 겹치지 않는 거리
const EDGE = 32;
const THUMBS = 8;
// 컷 앞뒤로 보이는 원본의 길이. 컷 길이에 대한 비율이다
const MARGIN_RATIO = 0.3;
// 짧은 쉬는 구간도 누를 수 있게 넓힌 거리
const REACH = 12;
const TAP_DISTANCE = 6;

type Shown = { from: number; to: number };
const shownAround = (clip: Clip, media: Media): Shown => {
  const margin = Math.max(clip.speed, (clip.end - clip.start) * MARGIN_RATIO);
  return { from: Math.max(0, clip.start - margin), to: Math.min(media.duration, clip.end + margin) };
};

type HandleProps = {
  edge: Edge;
  x: number;
  onStart: () => void;
  onMove: (edge: Edge, dx: number) => void;
  onEnd: () => void;
};

function Handle(props: HandleProps) {
  const { edge, x } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onStart(),
      onPanResponderMove: (_, { dx }) => latest.current.onMove(edge, dx),
      onPanResponderRelease: () => latest.current.onEnd(),
      onPanResponderTerminate: () => latest.current.onEnd(),
    }),
  ).current;
  return (
    <View
      {...pan.panHandlers}
      hitSlop={{ left: HANDLE, right: HANDLE }}
      style={[styles.handle, styles[edge], { left: x }]}
      accessible
      accessibilityLabel={edge === 'start' ? '앞 자르기 손잡이' : '뒤 자르기 손잡이'}
    >
      <View style={styles.grip} />
    </View>
  );
}

type Props = {
  clip: Clip;
  media: Media;
  // 컷이 시작하는 릴스 시각
  start: number;
  clock: SharedValue<number>;
  canSplit: boolean;
  canDelete: boolean;
  thumbUri: (name: string) => string;
  // 말이 쉬는 구간. on이면 지울 곳이다
  pauses: (Span & { on: boolean })[];
  // 지울 곳을 적은 버튼. 쉬는 곳이 없으면 null이다
  cutLabel: string | null;
  onPause: (span: Span) => void;
  onCutPauses: () => void;
  onTrimStart: () => void;
  onTrim: (edge: Edge, seconds: number) => void;
  onTrimEnd: () => void;
  onScrubStart: () => void;
  onScrub: (time: number, final: boolean) => void;
  onSplit: () => void;
  onDelete: () => void;
  onDone: () => void;
};

// 고른 컷 하나를 필름으로 펼쳐 보인다
export default function TrimBar(props: Props) {
  const { clip, media, start, clock, canSplit, canDelete, thumbUri, pauses, cutLabel } = props;
  const { onTrimStart, onTrim, onTrimEnd, onSplit, onDelete, onDone, onCutPauses } = props;
  const [width, setWidth] = useState(0);
  // 자르는 동안에는 보이는 구간을 그대로 둔다
  const [held, setHeld] = useState<Shown | null>(null);
  const shown = held ?? shownAround(clip, media);
  const perDp = width > 0 ? (shown.to - shown.from) / width : 1;
  const left = (clip.start - shown.from) / perDp;
  const right = (clip.end - shown.from) / perDp;

  const latest = useRef({ ...props, shown, perDp });
  useEffect(() => {
    latest.current = { ...props, shown, perDp };
  });
  const touched = useRef(0);
  const timeAt = (x: number) => {
    const now = latest.current;
    const at = (now.shown.from + x * now.perDp - now.clip.start) / now.clip.speed;
    return now.start + Math.min(clipLength(now.clip) - FRAME_SECONDS, Math.max(0, at));
  };
  // 누른 곳에서 가장 가까운 쉬는 구간을 지울 곳에서 빼거나 넣는다
  const tap = (x: number) => {
    const { shown: view, perDp: scale, pauses: spans, onPause } = latest.current;
    const far = ({ start: a, end: b }: Span) => {
      const at = view.from + x * scale;
      return Math.max(a - at, at - b, 0) / scale;
    };
    const near = [...spans].sort((a, b) => far(a) - far(b))[0];
    if (near && far(near) <= REACH) onPause(near);
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        touched.current = e.nativeEvent.locationX;
        latest.current.onScrubStart();
        latest.current.onScrub(timeAt(touched.current), false);
      },
      onPanResponderMove: (_, { dx }) => latest.current.onScrub(timeAt(touched.current + dx), false),
      onPanResponderRelease: (_, { dx }) => {
        latest.current.onScrub(timeAt(touched.current + dx), true);
        if (Math.abs(dx) < TAP_DISTANCE) tap(touched.current);
      },
      onPanResponderTerminate: (_, { dx }) => latest.current.onScrub(timeAt(touched.current + dx), true),
    }),
  ).current;

  const { speed } = clip;
  const length = clipLength(clip);
  const trimming = held !== null;
  const needle = useAnimatedStyle(() => {
    const at = clock.value - start;
    const inside = at > -0.05 && at < length + 0.05;
    return {
      opacity: !trimming && inside ? 1 : 0,
      transform: [{ translateX: left + (Math.min(length, Math.max(0, at)) * speed) / perDp - 1 }],
    };
  });
  const handles = {
    onStart: () => {
      setHeld(shown);
      onTrimStart();
    },
    onMove: (edge: Edge, dx: number) => onTrim(edge, (dx * latest.current.perDp) / latest.current.clip.speed),
    onEnd: () => {
      setHeld(null);
      onTrimEnd();
    },
  };

  return (
    <View style={styles.root}>
      <View style={styles.film} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.thumbs} pointerEvents="none">
          {Array.from({ length: THUMBS }, (_, i) => (
            <Image
              key={i}
              source={{ uri: thumbUri(thumbAt(media, shown.from + ((i + 0.5) / THUMBS) * (shown.to - shown.from))) }}
              style={styles.thumb}
              resizeMethod="resize"
            />
          ))}
        </View>
        <View {...pan.panHandlers} style={StyleSheet.absoluteFill} accessible accessibilityLabel="컷에서 장면 고르기" />
        {width > 0 && (
          <>
            {!trimming &&
              pauses.map(({ start: a, end: b, on }) => (
                <View
                  key={a}
                  style={[styles.pause, on && styles.shade, { left: (a - shown.from) / perDp, width: (b - a) / perDp }]}
                  pointerEvents="none"
                />
              ))}
            <View style={[styles.shade, styles.before, { width: left }]} pointerEvents="none" />
            <View style={[styles.shade, styles.after, { left: right }]} pointerEvents="none" />
            <View style={[styles.keep, { left, width: right - left }]} pointerEvents="none" />
            <Animated.View style={[styles.needle, needle]} pointerEvents="none" />
            <Handle edge="start" x={left - HANDLE} {...handles} />
            <Handle edge="end" x={right} {...handles} />
          </>
        )}
      </View>
      <View style={styles.note}>
        <Text style={styles.used}>{`${length.toFixed(1)}초 사용`}</Text>
        {cutLabel ? (
          <Button label={cutLabel} kind="secondary" small disabled={!pauses.some(({ on }) => on)} onPress={onCutPauses} />
        ) : (
          media.kind === 'video' && <Text style={styles.source}>{`원본 ${media.duration.toFixed(1)}초`}</Text>
        )}
      </View>
      <View style={styles.actions}>
        <Pressable
          style={({ pressed }) => [styles.trash, (!canDelete || pressed) && styles.dim]}
          onPress={onDelete}
          disabled={!canDelete}
          accessibilityRole="button"
          accessibilityLabel="컷 삭제"
          accessibilityState={{ disabled: !canDelete }}
        >
          <Trash2 size={22} color={colors.text} />
        </Pressable>
        <View style={styles.fill}>
          <Button label="여기서 나누기" kind="secondary" disabled={!canSplit} onPress={onSplit} />
        </View>
        <View style={styles.fill}>
          <Button label="완료" onPress={onDone} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { paddingTop: space.sm },
  film: { height: HEIGHT, marginHorizontal: EDGE + HANDLE },
  thumbs: { flex: 1, flexDirection: 'row', overflow: 'hidden' },
  thumb: { flex: 1, height: HEIGHT },
  shade: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(255, 255, 255, 0.72)' },
  // 빼 둔 곳은 양 끝만 표시한다
  pause: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.onVideo },
  before: { left: 0 },
  after: { right: 0 },
  keep: { position: 'absolute', top: 0, bottom: 0, borderTopWidth: 3, borderBottomWidth: 3, borderColor: colors.text },
  needle: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, backgroundColor: colors.onVideo },
  handle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: HANDLE,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  start: { borderTopLeftRadius: radius.sm, borderBottomLeftRadius: radius.sm },
  end: { borderTopRightRadius: radius.sm, borderBottomRightRadius: radius.sm },
  grip: { width: 2, height: 20, borderRadius: 1, backgroundColor: colors.bg },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.sm,
    paddingHorizontal: EDGE,
  },
  used: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
    fontVariant: ['tabular-nums'],
  },
  source: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg, paddingTop: space.md },
  trash: { ...hitArea, width: size.cta, height: size.cta, ...hand.button, backgroundColor: colors.high },
  dim: { opacity: disabledOpacity },
});
