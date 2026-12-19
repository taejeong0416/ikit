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
import { Lock, Plus, VolumeX } from 'lucide-react-native';

import { AD_TEXT } from '../../editor/caption';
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
import { formatTime, offsetToTime, PX_PER_SECOND, timeToOffset } from '../../editor/timeline';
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
// 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간
const MOMENTUM_WAIT_MS = 120;

type HandleProps = {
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
      onPanResponderMove: (_, gesture) => latest.current.onMove(edge, gesture.dx / PX_PER_SECOND),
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
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const touching = useRef(false);
  const trimming = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = totalDuration(project);
  const clips = clipRanges(project);
  const captions = captionRanges(project);
  const lead = Math.max(0, viewWidth / 2 + leadSeconds * PX_PER_SECOND);

  const scrollTo = useCallback((t: number) => {
    scrollRef.current?.scrollTo({ x: timeToOffset(t), animated: false });
  }, []);
  const clearReleaseTimer = () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
  };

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

  const timeOf = (e: NativeSyntheticEvent<NativeScrollEvent>) => offsetToTime(e.nativeEvent.contentOffset.x, total);

  const isSelected = (type: 'clip' | 'caption', id: string) => selection?.type === type && selection.id === id;
  const selectedClip = clips.find((range) => isSelected('clip', range.id));
  const trimTarget = selectedClip ?? captions.find((range) => isSelected('caption', range.id));
  const trimProps = {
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

  const ticks = Array.from({ length: Math.floor(total) + 1 }, (_, i) => i);
  const sponsored = project.brand !== null;

  return (
    <View
      style={[styles.root, { height: RULER_HEIGHT + CLIP_HEIGHT + size.hit * (sponsored ? 2 : 1) }]}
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
          style={{ width: lead + total * PX_PER_SECOND + viewWidth / 2, paddingLeft: lead }}
        >
          <View style={styles.ruler}>
            {ticks.map((second) => (
              <View key={second} style={[styles.tick, { left: second * PX_PER_SECOND }]}>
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
                  style={{ width: length * PX_PER_SECOND, height: CLIP_HEIGHT }}
                  onPress={() => onSelect({ type: 'clip', id: clip.id }, range)}
                  accessibilityRole="button"
                  accessibilityLabel={`클립 ${index + 1}`}
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.block, styles.clipBlock, selected && styles.selected]}>
                    {Array.from({ length: Math.ceil(length) }, (_, k) => (
                      <Image
                        key={k}
                        source={{ uri: thumbUri(thumbAt(media, clip.start + k)) }}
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
              style={[styles.add, { left: total * PX_PER_SECOND + HANDLE_WIDTH + space.sm }]}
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
                    { left: range.start * PX_PER_SECOND, width: (range.end - range.start) * PX_PER_SECOND },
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

          {sponsored && (
            <Pressable
              style={{ width: total * PX_PER_SECOND, height: size.hit }}
              onPress={() => onSelect({ type: 'ad' }, { id: 'ad', start: 0, end: total })}
              accessibilityRole="button"
              accessibilityLabel="광고 표시"
              accessibilityState={{ selected: selection?.type === 'ad' }}
            >
              <View
                style={[styles.block, styles.textBlock, styles.adBlock, selection?.type === 'ad' && styles.selected]}
              >
                <Lock size={16} color={colors.sub} />
                <Text style={styles.blockText}>{AD_TEXT}</Text>
              </View>
            </Pressable>
          )}

          {trimTarget && (
            <>
              <TrimHandle
                key={`${trimTarget.id}-start`}
                edge="start"
                x={lead + trimTarget.start * PX_PER_SECOND}
                {...trimProps}
              />
              <TrimHandle
                key={`${trimTarget.id}-end`}
                edge="end"
                x={lead + trimTarget.end * PX_PER_SECOND}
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
  thumb: { width: PX_PER_SECOND, height: '100%' },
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
  adBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: space.sm },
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
