import { useCallback, useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Lock } from 'lucide-react-native';

import { AD_TEXT } from '../../editor/caption';
import { clipFile, clipRanges, totalDuration, type Project, type Selection } from '../../editor/project';
import { sampleClips } from '../../editor/sampleClips';
import { formatTime, offsetToTime, PX_PER_SECOND, timeToOffset } from '../../editor/timeline';
import { colors, fonts, fontSize, radius, size, space } from '../../theme';

export type TimelineHandle = {
  scrollToTime: (time: number) => void;
  jumpTo: (time: number) => void;
};

type Block = { start: number; duration: number };

type Props = {
  ref?: Ref<TimelineHandle>;
  project: Project;
  time: number;
  playing: boolean;
  selection: Selection;
  onSelect: (selection: NonNullable<Selection>, block: Block) => void;
  onClear: () => void;
  onScrubStart: () => void;
  onScrub: (time: number, final: boolean) => void;
};

const RULER_HEIGHT = 20;
const BLOCK_BORDER = 2;
// 손을 뗀 뒤 관성 스크롤이 시작되는지 기다리는 시간
const MOMENTUM_WAIT_MS = 120;

export default function Timeline({
  ref,
  project,
  time,
  playing,
  selection,
  onSelect,
  onClear,
  onScrubStart,
  onScrub,
}: Props) {
  const [viewWidth, setViewWidth] = useState(0);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const touching = useRef(false);
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const total = totalDuration(project);
  const ranges = clipRanges(project);

  const scrollTo = useCallback((t: number) => {
    scrollRef.current?.scrollTo({ x: timeToOffset(t), animated: false });
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      scrollToTime: (t) => {
        if (!touching.current) scrollTo(t);
      },
      // 관성 스크롤을 끊고 옮긴다
      jumpTo: (t) => {
        if (releaseTimer.current) clearTimeout(releaseTimer.current);
        releaseTimer.current = null;
        touching.current = false;
        scrollTo(t);
      },
    }),
    [scrollTo],
  );

  // 재생 중에는 플레이어 시각으로 EditorScreen이 직접 맞춘다
  useEffect(() => {
    if (!playing && !touching.current) scrollTo(time);
  }, [time, playing, viewWidth, total, scrollTo]);

  const clearReleaseTimer = () => {
    if (releaseTimer.current) clearTimeout(releaseTimer.current);
    releaseTimer.current = null;
  };
  const timeOf = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    offsetToTime(e.nativeEvent.contentOffset.x, total);

  const isSelected = (type: 'clip' | 'caption' | 'ad', clipId?: string) =>
    selection !== null &&
    selection.type === type &&
    (selection.type === 'ad' || selection.clipId === clipId);

  const adBlock: Block = { start: 0, duration: total };
  const ticks = Array.from({ length: Math.ceil(total) + 1 }, (_, i) => i);

  return (
    <View style={styles.root} onLayout={(e) => {
        const { width } = e.nativeEvent.layout;
        if (width > 0) setViewWidth(width);
      }}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onContentSizeChange={() => {
          if (!playing && !touching.current) scrollTo(time);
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
          style={{ width: total * PX_PER_SECOND + viewWidth, paddingHorizontal: viewWidth / 2 }}
        >
          <View style={styles.ruler}>
            {ticks.map((second) => (
              <View key={second} style={[styles.tick, { left: second * PX_PER_SECOND }]}>
                <View style={styles.tickLine} />
                <Text style={styles.tickText}>{formatTime(second)}</Text>
              </View>
            ))}
          </View>

          <View style={styles.track}>
            {ranges.map((range, index) => {
              const clip = project.clips[index];
              const thumbs = sampleClips[clipFile(clip)].thumbs;
              const selected = isSelected('clip', clip.id);
              return (
                <Pressable
                  key={clip.id}
                  style={{ width: range.duration * PX_PER_SECOND, height: size.hit }}
                  onPress={() => onSelect({ type: 'clip', clipId: clip.id }, range)}
                  accessibilityRole="button"
                  accessibilityLabel={`클립 ${index + 1}`}
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.block, styles.clipBlock, selected && styles.selected]}>
                    {Array.from({ length: Math.ceil(range.duration) }, (_, k) => (
                      <Image
                        key={k}
                        source={thumbs[Math.min(k, thumbs.length - 1)]}
                        style={styles.thumb}
                        resizeMode="cover"
                      />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.track}>
            {ranges.map((range, index) => {
              const clip = project.clips[index];
              const text = clip.caption.text.trim();
              const selected = isSelected('caption', clip.id);
              return (
                <Pressable
                  key={clip.id}
                  style={{ width: range.duration * PX_PER_SECOND, height: size.hit }}
                  onPress={() => onSelect({ type: 'caption', clipId: clip.id }, range)}
                  accessibilityRole="button"
                  accessibilityLabel={`자막 ${index + 1}: ${text || '자막 없음'}`}
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.block, styles.textBlock, selected && styles.selected]}>
                    <Text style={[styles.blockText, !text && styles.emptyText]} numberOfLines={1}>
                      {text || '자막 없음'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.track}>
            <Pressable
              style={{ width: total * PX_PER_SECOND, height: size.hit }}
              onPress={() => onSelect({ type: 'ad' }, adBlock)}
              accessibilityRole="button"
              accessibilityLabel="광고 표시"
              accessibilityState={{ selected: isSelected('ad') }}
            >
              <View style={[styles.block, styles.textBlock, styles.adBlock, isSelected('ad') && styles.selected]}>
                <Lock size={16} color={colors.sub} />
                <Text style={styles.blockText}>{AD_TEXT}</Text>
              </View>
            </Pressable>
          </View>
        </Pressable>
      </ScrollView>
      <View style={[styles.playhead, { left: viewWidth / 2 - 1 }]} pointerEvents="none" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: RULER_HEIGHT + size.hit * 3, backgroundColor: colors.surface },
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
  track: { flexDirection: 'row', height: size.hit },
  block: {
    flex: 1,
    marginVertical: space.xs,
    borderRadius: radius.sm,
    borderWidth: BLOCK_BORDER,
    overflow: 'hidden',
  },
  clipBlock: { flexDirection: 'row', borderColor: colors.surface },
  thumb: { width: PX_PER_SECOND, height: '100%' },
  textBlock: {
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  adBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: space.sm },
  blockText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  emptyText: { color: colors.sub },
  selected: { borderColor: colors.text },
  playhead: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.text,
  },
});
