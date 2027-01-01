import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  Image,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { AndroidHaptics, performAndroidHapticsAsync, selectionAsync } from 'expo-haptics';
import { Blend, Flag, Plus, VolumeX } from 'lucide-react-native';

import { artOf } from '../../editor/artStickers';
import { anchorRange, OVERLAY_NAME, type Overlay } from '../../editor/overlays';
import { SOUND_NAME, soundRanges } from '../../editor/sounds';
import {
  captionRanges,
  clipRanges,
  coverTime,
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
  packRows,
  snapShift,
  tickStep,
  timeToOffset,
} from '../../editor/timeline';
import { colors, fonts, fontSize, radius, size, space } from '../../theme';
import Waveform from './Waveform';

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
  // 얹은 요소나 소리를 끌어 시간을 옮긴다
  onSlide: (seconds: number) => void;
  onTrimEnd: () => void;
  onTransition: (clipId: string) => void;
  onAddVideo: () => void;
};

const RULER_HEIGHT = 20;
const CLIP_HEIGHT = 56;
const BLOCK_BORDER = 2;
const HANDLE_WIDTH = 18;
const JOINT = 24;
// 전환 버튼을 보이는 클립의 최소 너비
const JOINT_ROOM = 40;
// 얹은 요소와 소리가 많으면 이만큼만 보이고 위아래로 민다
const MAX_ROWS = 2;
const THUMB_WIDTH = 60;
// 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간
const MOMENTUM_WAIT_MS = 120;
// 컷 경계와 재생선에 붙는 거리(dp)
const SNAP_REACH = 8;
const HANDLE_REACH = 15;
// 짧은 블록에서도 끌어 옮기게 손잡이가 덮지 않는 폭
const GRAB_WIDTH = 24;

const buzz = () =>
  Platform.OS === 'android' ? performAndroidHapticsAsync(AndroidHaptics.Clock_Tick) : selectionAsync();

type Touches = readonly { pageX: number; pageY: number }[];
const fingerGap = ([a, b]: Touches) => Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);

const titleOf = ({ content }: Overlay) => {
  if ('text' in content) return content.text;
  if (content.kind === 'art') return artOf(content.name).label;
  return OVERLAY_NAME[content.kind];
};

type SlideProps = {
  scale: number;
  children: ReactNode;
  onStart: () => void;
  onMove: (seconds: number) => void;
  onEnd: () => void;
};

// 고른 요소는 좌우로 끌어 옮긴다
function SlideBlock(props: SlideProps) {
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onStart(),
      onPanResponderMove: (_, gesture) => latest.current.onMove(gesture.dx / latest.current.scale),
      onPanResponderRelease: () => latest.current.onEnd(),
      onPanResponderTerminate: () => latest.current.onEnd(),
    }),
  ).current;
  return (
    <View {...pan.panHandlers} style={styles.fill} accessible accessibilityLabel="끌어서 시간 옮기기">
      {props.children}
    </View>
  );
}

type HandleProps = {
  scale: number;
  edge: Edge;
  x: number;
  top: number;
  height: number;
  // 손잡이를 블록 안쪽에서도 누를 수 있는 폭
  inner: number;
  onStart: () => void;
  onMove: (edge: Edge, seconds: number) => void;
  onEnd: () => void;
};

function TrimHandle(props: HandleProps) {
  const { edge, x, top, height, inner } = props;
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
      hitSlop={edge === 'start' ? { left: HANDLE_REACH, right: inner } : { left: inner, right: HANDLE_REACH }}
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
  const { onSelect, onClear, onScrubStart, onScrub, onTrimStart, onTrim, onSlide, onTrimEnd } = props;
  const { onTransition, onAddVideo } = props;
  const [viewWidth, setViewWidth] = useState(0);
  const [scale, setScale] = useState(DEFAULT_SCALE);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowsRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const touching = useRef(false);
  const trimming = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = totalDuration(project);
  const clips = clipRanges(project);
  const captions = captionRanges(project);
  const overlays = project.overlays.map((overlay) => ({ overlay, range: anchorRange(project, overlay) }));
  const rows = packRows(overlays.map(({ range }) => range));
  const overlayRows = Math.max(0, ...rows.map((row) => row + 1));
  // 소리는 얹은 요소 아래에 놓는다
  const sounds = soundRanges(project);
  const soundRows = packRows(sounds).map((row) => overlayRows + row);
  const rowCount = Math.max(overlayRows, ...soundRows.map((row) => row + 1));
  // 자막이 없으면 얹은 요소와 소리가 그 줄부터 쓴다
  const captionRows = captions.length > 0 ? 1 : 0;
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

  const isSelected = (type: NonNullable<Selection>['type'], id: string) => selection?.type === type && selection.id === id;
  const selectedClip = clips.find((range) => isSelected('clip', range.id));
  const overlayAt = overlays.findIndex(({ overlay }) => isSelected('overlay', overlay.id));
  const soundAt = sounds.findIndex((range) => isSelected('sound', range.id));
  const trimTarget =
    selectedClip ??
    captions.find((range) => isSelected('caption', range.id)) ??
    overlays[overlayAt]?.range ??
    sounds[soundAt];
  // 끌기 시작할 때의 블록과 붙을 자리
  const grabbed = useRef<{ start: number; end: number; targets: number[] } | null>(null);
  const snapRef = useRef<number | null>(null);
  const [snapAt, setSnapAt] = useState<number | null>(null);
  const markSnap = (at: number | null) => {
    if (at !== null && at !== snapRef.current) buzz();
    snapRef.current = at;
    setSnapAt(at);
  };
  const snapped = (edges: ('start' | 'end')[], seconds: number) => {
    const block = grabbed.current;
    if (!block) return seconds;
    const { shift, at } = snapShift(edges.map((edge) => block[edge]), block.targets, seconds, SNAP_REACH / scale);
    markSnap(at);
    return shift;
  };
  // 더 움직일 수 없어 붙지 못했으면 선을 보이지 않는다
  const touches = (at: number) =>
    trimTarget !== undefined && [trimTarget.start, trimTarget.end].some((edge) => Math.abs(edge - at) < 0.01);
  const dragging = {
    scale,
    onStart: () => {
      trimming.current = true;
      // 컷을 자르면 경계가 함께 움직여 붙을 자리가 없다
      grabbed.current =
        trimTarget && !selectedClip
          ? { start: trimTarget.start, end: trimTarget.end, targets: [0, ...clips.map(({ end }) => end), time] }
          : null;
      onTrimStart();
    },
    onEnd: () => {
      trimming.current = false;
      grabbed.current = null;
      markSnap(null);
      onTrimEnd();
    },
  };
  const selectedRow = rows[overlayAt] ?? soundRows[soundAt] ?? -1;
  useEffect(() => {
    rowsRef.current?.scrollTo({ y: Math.max(0, selectedRow + 1 - MAX_ROWS) * size.hit });
  }, [selectedRow]);
  const trackTop = selectedClip ? 0 : CLIP_HEIGHT + (selectedRow >= 0 ? (selectedRow + captionRows) * size.hit : 0);
  const trimProps = {
    ...dragging,
    top: space.xs + RULER_HEIGHT + trackTop,
    height: (selectedClip ? CLIP_HEIGHT : size.hit) - 2 * space.xs,
    inner: trimTarget
      ? Math.max(0, Math.min(HANDLE_REACH, ((trimTarget.end - trimTarget.start) * scale - GRAB_WIDTH) / 2))
      : 0,
    onMove: (edge: Edge, seconds: number) => onTrim(edge, snapped([edge], seconds)),
  };
  const slide = (seconds: number) => onSlide(snapped(['start', 'end'], seconds));

  const step = tickStep(scale);
  const ticks = Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);

  return (
    <View
      {...pinchPan.panHandlers}
      style={[styles.root, { height: RULER_HEIGHT + CLIP_HEIGHT + (captionRows + Math.min(rowCount, MAX_ROWS)) * size.hit }]}
      onLayout={(e) => setViewWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={rowsRef}
        nestedScrollEnabled
        scrollEnabled={rowCount > MAX_ROWS}
        showsVerticalScrollIndicator={false}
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
              {project.cover && (
                <View
                  style={[styles.cover, { left: coverTime(project) * scale }]}
                  accessible
                  accessibilityLabel={`커버 ${formatTime(coverTime(project))}`}
                >
                  <Flag size={12} color={colors.bg} />
                </View>
              )}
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
                          source={{ uri: thumbUri(thumbAt(media, clip.start + ((k * THUMB_WIDTH) / scale) * clip.speed)) }}
                          style={styles.thumb}
                          resizeMode="cover"
                          resizeMethod="resize"
                        />
                      ))}
                      {clip.muted && (
                        <View style={styles.muted}>
                          <VolumeX size={14} color={colors.onVideo} />
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })}
              {clips.slice(0, -1).map((range, index) => {
                const next = clips[index + 1];
                const room = Math.min(range.end - range.start, next.end - next.start) * scale;
                const { id, transition } = project.clips[index];
                if (room < JOINT_ROOM || isSelected('clip', id) || isSelected('clip', next.id)) return null;
                return (
                  <Pressable
                    key={`${id}-joint`}
                    style={[
                      styles.joint,
                      { left: range.end * scale - JOINT / 2 },
                      transition !== null && styles.jointOn,
                    ]}
                    hitSlop={(size.hit - JOINT) / 2}
                    onPress={() => onTransition(id)}
                    accessibilityRole="button"
                    accessibilityLabel={`클립 ${index + 1}, ${index + 2} 사이 전환`}
                    accessibilityState={{ selected: transition !== null }}
                  >
                    <Blend size={14} color={transition ? colors.bg : colors.text} />
                  </Pressable>
                );
              })}
              <Pressable
                style={[styles.add, { left: total * scale + HANDLE_WIDTH + space.sm }]}
                onPress={onAddVideo}
                accessibilityRole="button"
                accessibilityLabel="끝에 장면 추가"
              >
                <Plus size={24} color={colors.bg} />
              </Pressable>
            </View>

            {captionRows > 0 && (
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
              </View>
            )}

            <View style={{ height: rowCount * size.hit }}>
              {overlays.map(({ overlay, range }, i) => {
                const selected = isSelected('overlay', overlay.id);
                const block = (
                  <View style={[styles.block, styles.overlayBlock, selected && styles.selected]}>
                    <Text style={styles.blockText} numberOfLines={1}>
                      {titleOf(overlay)}
                    </Text>
                  </View>
                );
                const place = {
                  top: rows[i] * size.hit,
                  left: range.start * scale,
                  width: (range.end - range.start) * scale,
                };
                return selected ? (
                  <View key={overlay.id} style={[styles.placed, place]}>
                    <SlideBlock {...dragging} onMove={slide}>
                      {block}
                    </SlideBlock>
                  </View>
                ) : (
                  <Pressable
                    key={overlay.id}
                    style={[styles.placed, place]}
                    onPress={() => onSelect({ type: 'overlay', id: overlay.id }, range)}
                    accessibilityRole="button"
                    accessibilityLabel={`${OVERLAY_NAME[overlay.content.kind]} ${titleOf(overlay)}`}
                  >
                    {block}
                  </Pressable>
                );
              })}
              {sounds.map((range, i) => {
                const sound = project.sounds.find((s) => s.id === range.id)!;
                const selected = isSelected('sound', sound.id);
                const seconds = range.end - range.start;
                const block = (
                  <View style={[styles.block, styles.soundBlock, selected && styles.selected]}>
                    <Waveform
                      wave={sound.wave}
                      from={sound.from}
                      seconds={seconds}
                      scale={scale}
                      height={size.hit - 2 * (space.xs + BLOCK_BORDER)}
                    />
                    <Text style={styles.soundText} numberOfLines={1}>
                      {sound.name}
                    </Text>
                  </View>
                );
                const place = { top: soundRows[i] * size.hit, left: range.start * scale, width: seconds * scale };
                return selected ? (
                  <View key={sound.id} style={[styles.placed, place]}>
                    <SlideBlock {...dragging} onMove={slide}>
                      {block}
                    </SlideBlock>
                  </View>
                ) : (
                  <Pressable
                    key={sound.id}
                    style={[styles.placed, place]}
                    onPress={() => onSelect({ type: 'sound', id: sound.id }, range)}
                    accessibilityRole="button"
                    accessibilityLabel={`${SOUND_NAME[sound.kind]} ${sound.name}`}
                  >
                    {block}
                  </Pressable>
                );
              })}
            </View>

            {snapAt !== null && touches(snapAt) && (
              <View style={[styles.snap, { left: lead + snapAt * scale - 1 }]} pointerEvents="none" />
            )}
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
      </ScrollView>
      <View style={[styles.playhead, { left: viewWidth / 2 - 1 }]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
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
  joint: {
    position: 'absolute',
    top: (CLIP_HEIGHT - JOINT) / 2,
    width: JOINT,
    height: JOINT,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  jointOn: { backgroundColor: colors.text },
  cover: {
    position: 'absolute',
    top: 2,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    backgroundColor: colors.text,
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
  overlayBlock: {
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderColor: colors.hairline,
    backgroundColor: colors.line,
  },
  soundBlock: { borderColor: colors.hairline, backgroundColor: colors.bg },
  soundText: {
    position: 'absolute',
    top: 0,
    left: space.sm,
    right: 0,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  blockText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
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
  snap: { position: 'absolute', top: RULER_HEIGHT, bottom: 0, width: 2, backgroundColor: colors.accent },
  playhead: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.accent },
});
