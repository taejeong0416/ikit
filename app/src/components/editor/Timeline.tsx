import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import {
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Plus, VolumeX } from 'lucide-react-native';

import {
  captionRanges,
  clipRanges,
  thumbAt,
  totalDuration,
  type Edge,
  type Project,
  type Range,
  type Selection,
} from '../../editor/project';
import {
  clampScale,
  DEFAULT_SCALE,
  formatTime,
  offsetToTime,
  tickStep,
  timeToOffset,
} from '../../editor/timeline';
import { colors, fonts, fontSize, radius, size, space } from '../../theme';

export type TimelineHandle = {
  scrollToTime: (time: number) => void;
  jumpTo: (time: number) => void;
};

type Props = {
  ref?: Ref<TimelineHandle>;
  project: Project;
  time: number;
  playing: boolean;
  selection: Selection;
  // 앞을 자르는 동안 블록의 왼쪽 끝이 손가락을 따라오게 민 시간
  leadSeconds: number;
  thumbUri: (name: string) => string;
  onSelect: (selection: NonNullable<Selection>, block: Range) => void;
  onClear: () => void;
  onScrubStart: () => void;
  onScrub: (time: number, final: boolean) => void;
  onTrimStart: () => void;
  onTrim: (edge: Edge, seconds: number) => void;
  onTrimEnd: () => void;
  onAddVideo: () => void;
  onAddCaption: () => void;
};

const RULER_HEIGHT = 20;
const CLIP_HEIGHT = 56;
const BLOCK_BORDER = 2;
const HANDLE_WIDTH = 18;
const THUMB_WIDTH = 60;
// 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간
const MOMENTUM_WAIT_MS = 120;

type Touches = readonly { pageX: number; pageY: number }[];
const fingerGap = ([a, b]: Touches) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

type HandleProps = {
  scale: number;
  edge: Edge;
  x: number;
  top: number;
  height: number;
  onStart: () => void;
  onMove: (edge: Edge, seconds: number) => void;
  onEnd: () => void;
};

function TrimHandle(props: HandleProps) {
  const { edge, x, top, height } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onStart(),
      onPanResponderMove: (_, gesture) => latest.current.onMove(edge, gesture.dx / latest.current.scale),
      onPanResponderRelease: () => latest.current.onEnd(),
      onPanResponderTerminate: () => latest.current.onEnd(),
    }),
  ).current;

  return (
    <View
      {...pan.panHandlers}
      hitSlop={{ left: 15, right: 15 }}
      style={[styles.handle, styles[edge], { top, height, left: edge === 'start' ? x - HANDLE_WIDTH : x }]}
      accessibilityLabel={edge === 'start' ? '앞 자르기 손잡이' : '뒤 자르기 손잡이'}
      accessible
    >
      <View style={styles.grip} />
    </View>
  );
}

export default function Timeline(props: Props) {
  const { ref, project, time, playing, selection, leadSeconds, thumbUri } = props;
  const { onSelect, onClear, onScrubStart, onScrub, onTrimStart, onTrim, onTrimEnd, onAddVideo, onAddCaption } = props;
  const [viewWidth, setViewWidth] = useState(0);
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const touching = useRef(false);
  const trimming = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = totalDuration(project);
  const clips = clipRanges(project);
  const captions = captionRanges(project);
  const lead = Math.max(0, viewWidth / 2 + leadSeconds * scale);

  const scrollTo = useCallback(
    (t: number) => {
      scrollRef.current?.scrollTo({ x: timeToOffset(t, scale), animated: false });
    },
    [scale],
  );
  const clearReleaseTimer = () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
  };

  // 두 손가락이 닿으면 스크롤 대신 배율을 바꾼다
  const pinch = useRef({ gap: 1, scale: DEFAULT_SCALE });
  const onPinchStart = useRef((_: Touches) => {});
  useEffect(() => {
    onPinchStart.current = (touches) => {
      pinch.current = { gap: fingerGap(touches), scale };
      clearReleaseTimer();
      touching.current = false;
      onScrubStart();
    };
  });
  const pinchPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2,
      onMoveShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => onPinchStart.current(e.nativeEvent.touches),
      onPanResponderMove: (e) => {
        const { touches } = e.nativeEvent;
        if (touches.length !== 2) return;
        setScale(clampScale((pinch.current.scale * fingerGap(touches)) / pinch.current.gap));
      },
    }),
  ).current;

  useImperativeHandle(
    ref,
    () => ({
      scrollToTime: (t) => {
        if (!touching.current) scrollTo(t);
      },
      // 관성 스크롤을 끊고 옮긴다
      jumpTo: (t) => {
        clearReleaseTimer();
        touching.current = false;
        scrollTo(t);
      },
    }),
    [scrollTo],
  );

  // 재생 중에는 플레이어 시각으로 EditorScreen이 직접 맞춘다
  useEffect(() => {
    if (!playing && !touching.current && !trimming.current) scrollTo(time);
  }, [time, playing, viewWidth, total, scrollTo]);

  const timeOf = (e: NativeSyntheticEvent<NativeScrollEvent>) => offsetToTime(e.nativeEvent.contentOffset.x, total, scale);

  const isSelected = (type: 'clip' | 'caption', id: string) => selection?.type === type && selection.id === id;
  const selectedClip = clips.find((range) => isSelected('clip', range.id));
  const trimTarget = selectedClip ?? captions.find((range) => isSelected('caption', range.id));
  const trimProps = {
    scale,
    top: space.xs + (selectedClip ? RULER_HEIGHT : RULER_HEIGHT + CLIP_HEIGHT),
    height: (selectedClip ? CLIP_HEIGHT : size.hit) - 2 * space.xs,
    onStart: () => {
      trimming.current = true;
      onTrimStart();
    },
    onMove: onTrim,
    onEnd: () => {
      trimming.current = false;
      onTrimEnd();
    },
  };

  const step = tickStep(scale);
  const ticks = Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);

  return (
    <View
      {...pinchPan.panHandlers}
      style={[styles.root, { height: RULER_HEIGHT + CLIP_HEIGHT + size.hit }]}
      onLayout={(e) => setViewWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onContentSizeChange={() => {
          if (!playing && !touching.current && !trimming.current) scrollTo(time);
        }}
        onScrollBeginDrag={() => {
          clearReleaseTimer();
          touching.current = true;
          onScrubStart();
        }}
        onScrollEndDrag={(e) => {
          onScrub(timeOf(e), true);
          clearReleaseTimer();
          releaseTimer.current = setTimeout(() => {
            touching.current = false;
          }, MOMENTUM_WAIT_MS);
        }}
        onMomentumScrollBegin={clearReleaseTimer}
        onMomentumScrollEnd={(e) => {
          if (!touching.current) return;
          onScrub(timeOf(e), true);
          touching.current = false;
        }}
        onScroll={(e) => {
          if (touching.current) onScrub(timeOf(e), false);
        }}
      >
        <Pressable
          accessible={false}
          onPress={onClear}
          style={{ width: lead + total * scale + viewWidth / 2, paddingLeft: lead }}
        >
          <View style={styles.ruler}>
            {ticks.map((second) => (
              <View key={second} style={[styles.tick, { left: second * scale }]}>
                <View style={styles.tickLine} />
                <Text style={styles.tickText}>{formatTime(second)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.clipTrack}>
            {clips.map((range, index) => {
              const clip = project.clips[index];
              const media = project.media.find((m) => m.id === clip.mediaId)!;
              const selected = isSelected('clip', clip.id);
              const length = range.end - range.start;
              return (
                <Pressable
                  key={clip.id}
                  style={{ width: length * scale, height: CLIP_HEIGHT }}
                  onPress={() => onSelect({ type: 'clip', id: clip.id }, range)}
                  accessibilityRole="button"
                  accessibilityLabel={`클립 ${index + 1}`}
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.block, styles.clipBlock, selected && styles.selected]}>
                    {Array.from({ length: Math.ceil((length * scale) / THUMB_WIDTH) }, (_, k) => (
                      <Image
                        key={k}
                        source={{ uri: thumbUri(thumbAt(media, clip.start + (k * THUMB_WIDTH) / scale)) }}
                        style={styles.thumb}
                        resizeMode="cover"
                        resizeMethod="resize"
                      />
                    ))}
                    {clip.muted && (
                      <View style={styles.muted}>
                        <VolumeX size={14} color={colors.text} />
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
            <Pressable
              style={[styles.add, { left: total * scale + HANDLE_WIDTH + space.sm }]}
              onPress={onAddVideo}
              accessibilityRole="button"
              accessibilityLabel="끝에 영상 추가"
            >
              <Plus size={24} color={colors.bg} />
            </Pressable>
          </View>

          <View style={styles.track}>
            {captions.map((range) => {
              const caption = project.captions.find((c) => c.id === range.id)!;
              const selected = isSelected('caption', range.id);
              return (
                <Pressable
                  key={range.id}
                  style={[
                    styles.placed,
                    { left: range.start * scale, width: (range.end - range.start) * scale },
                  ]}
                  onPress={() => onSelect({ type: 'caption', id: range.id }, range)}
                  accessibilityRole="button"
                  accessibilityLabel={`자막: ${caption.text}`}
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.block, styles.textBlock, selected && styles.selected]}>
                    <Text style={styles.blockText} numberOfLines={1}>
                      {caption.text}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {captions.length === 0 && (
              <Pressable style={styles.hint} onPress={onAddCaption} accessibilityRole="button">
                <Plus size={16} color={colors.sub} />
                <Text style={styles.hintText}>자막을 넣어 보세요</Text>
              </Pressable>
            )}
          </View>

          {trimTarget && (
            <>
              <TrimHandle
                key={`${trimTarget.id}-start`}
                edge="start"
                x={lead + trimTarget.start * scale}
                {...trimProps}
              />
              <TrimHandle
                key={`${trimTarget.id}-end`}
                edge="end"
                x={lead + trimTarget.end * scale}
                {...trimProps}
              />
            </>
          )}
        </Pressable>
      </ScrollView>
      <View style={[styles.playhead, { left: viewWidth / 2 - 1 }]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.surface },
  ruler: { height: RULER_HEIGHT },
  tick: { position: 'absolute', top: 0, flexDirection: 'row', alignItems: 'flex-end', height: RULER_HEIGHT },
  tickLine: { width: 1, height: 8, marginBottom: 4, backgroundColor: colors.line },
  tickText: {
    marginLeft: space.xs,
    marginBottom: 2,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  clipTrack: { flexDirection: 'row', height: CLIP_HEIGHT },
  track: { height: size.hit },
  placed: { position: 'absolute', height: size.hit },
  block: {
    flex: 1,
    marginVertical: space.xs,
    borderRadius: radius.sm,
    borderWidth: BLOCK_BORDER,
    overflow: 'hidden',
  },
  clipBlock: { flexDirection: 'row', borderColor: colors.surface },
  thumb: { width: THUMB_WIDTH, height: '100%' },
  muted: {
    position: 'absolute',
    left: space.xs,
    bottom: space.xs,
    padding: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.overlay,
  },
  add: {
    position: 'absolute',
    top: space.xs,
    width: size.hit,
    height: size.hit,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.text,
  },
  textBlock: {
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  blockText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  hint: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: size.hit,
    paddingHorizontal: space.sm,
  },
  hintText: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  selected: { borderColor: colors.text },
  handle: {
    position: 'absolute',
    width: HANDLE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  start: { borderTopLeftRadius: radius.sm, borderBottomLeftRadius: radius.sm },
  end: { borderTopRightRadius: radius.sm, borderBottomRightRadius: radius.sm },
  grip: { width: 2, height: 16, backgroundColor: colors.bg },
  playhead: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.text },
});
