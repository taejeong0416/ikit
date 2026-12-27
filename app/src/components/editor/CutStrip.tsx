import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Plus, VolumeX } from 'lucide-react-native';

import { clipLength, thumbAt, type Project } from '../../editor/project';
import { colors, fonts, fontSize, radius, size, space } from '../../theme';
import Press from '../Press';

const CARD = { width: 54, height: 76 };
const STEP = CARD.width + space.sm;
const HOLD_MS = 180;

type Props = {
  project: Project;
  // 재생선이 놓인 컷
  currentId: string;
  thumbUri: (name: string) => string;
  onOpen: (id: string) => void;
  onPlace: (id: string, index: number) => void;
  onAdd: () => void;
  // 오른쪽 끝에 떠 있는 채팅 버튼의 자리를 비운다
  clear: boolean;
};
type Drag = { id: string; from: number; to: number; x: number };

// 길게 눌러 옆으로 끌면 순서가 바뀐다
export default function CutStrip(props: Props) {
  const { project, currentId, thumbUri, onOpen, onAdd, clear } = props;
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const moving = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const current = project.clips.findIndex((clip) => clip.id === currentId);
  useEffect(() => {
    scrollRef.current?.scrollTo({ x: Math.max(0, (current - 1) * STEP) });
  }, [current]);
  const set = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const drop = () => {
    const done = dragRef.current;
    moving.current = false;
    set(null);
    if (done && done.to !== done.from) latest.current.onPlace(done.id, done.to);
  };
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => dragRef.current !== null,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        moving.current = true;
      },
      onPanResponderMove: (_, { dx }) => {
        const held = dragRef.current;
        if (!held) return;
        const last = latest.current.project.clips.length - 1;
        const to = Math.min(last, Math.max(0, Math.round(held.from + dx / STEP)));
        set({ ...held, x: dx, to });
      },
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop,
    }),
  ).current;

  // 끄는 카드가 들어갈 자리를 비워 보인다
  const shiftOf = (index: number) => {
    if (!drag) return 0;
    if (index === drag.from) return drag.x;
    if (index > drag.from && index <= drag.to) return -STEP;
    if (index < drag.from && index >= drag.to) return STEP;
    return 0;
  };

  return (
    <View {...pan.panHandlers}>
      <ScrollView
        ref={scrollRef}
        horizontal
        scrollEnabled={drag === null}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.body, clear && styles.clear]}
      >
        {project.clips.map((clip, index) => {
          const media = project.media.find((m) => m.id === clip.mediaId)!;
          const seconds = `${clipLength(clip).toFixed(1)}초`;
          const lifted = drag?.id === clip.id;
          return (
            <Pressable
              key={clip.id}
              style={[
                styles.card,
                { transform: [{ translateX: shiftOf(index) }, { scale: lifted ? 1.06 : 1 }] },
                lifted && styles.lifted,
              ]}
              delayLongPress={HOLD_MS}
              onPress={() => onOpen(clip.id)}
              onLongPress={() => set({ id: clip.id, from: index, to: index, x: 0 })}
              // 길게 누르기만 하고 놓은 경우. 끌기가 시작될 때도 불린다
              onPressOut={() => {
                if (!moving.current) set(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`컷 ${index + 1}, ${seconds}`}
              accessibilityHint={`누르면 이 컷${clip.id === currentId ? '을 다듬고' : '으로 가고'}, 길게 눌러 끌면 순서가 바뀌어요`}
              accessibilityState={{ selected: clip.id === currentId }}
            >
              <Image source={{ uri: thumbUri(thumbAt(media, clip.start)) }} style={styles.thumb} resizeMethod="resize" />
              {clip.muted && (
                <View style={styles.muted}>
                  <VolumeX size={12} color={colors.onVideo} />
                </View>
              )}
              <View style={styles.length}>
                <Text style={styles.lengthText}>{seconds}</Text>
              </View>
              {clip.id === currentId && (
                <View style={styles.current}>
                  <View style={styles.currentInner} />
                </View>
              )}
            </Pressable>
          );
        })}
        <Press
          card
          style={[styles.card, styles.add]}
          onPress={onAdd}
          accessibilityRole="button"
          accessibilityLabel="끝에 장면 추가"
        >
          <Plus size={24} color={colors.text} />
        </Press>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: '100%', height: '100%' },
  body: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  clear: { paddingRight: size.chat + 2 * space.lg },
  card: { ...CARD, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.raised },
  lifted: { zIndex: 1 },
  muted: {
    position: 'absolute',
    top: space.sm,
    left: space.sm,
    padding: space.xs,
    borderRadius: radius.full,
    backgroundColor: colors.overlay,
  },
  length: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingVertical: space.xs,
    backgroundColor: colors.overlay,
  },
  lengthText: {
    color: colors.onVideo,
    fontFamily: fonts.semibold,
    fontSize: fontSize.small,
    fontVariant: ['tabular-nums'],
  },
  current: {
    ...StyleSheet.absoluteFill,
    borderWidth: 3,
    borderColor: colors.text,
    borderRadius: radius.sm,
  },
  // 어두운 장면에서도 테두리가 보이게 흰 선을 덧댄다
  currentInner: { flex: 1, borderWidth: 2, borderColor: colors.onVideo, borderRadius: radius.sm - 3 },
  add: { alignItems: 'center', justifyContent: 'center' },
});
