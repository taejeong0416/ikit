import { useEffect, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { clipLength, thumbAt, type Project } from '../../editor/project';
import { colors, fonts, fontSize, radius, space } from '../../theme';

const TILE = 56;
const STEP = TILE + space.sm;
const HOLD_MS = 180;

type Props = {
  project: Project;
  selectedId: string | undefined;
  thumbUri: (name: string) => string;
  onSelect: (id: string) => void;
  onPlace: (id: string, index: number) => void;
};
type Drag = { id: string; from: number; to: number; x: number };

// 길게 눌러 끌면 순서가 바뀐다
export default function ReorderStrip(props: Props) {
  const { project, selectedId, thumbUri, onSelect } = props;
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const moving = useRef(false);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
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
        const current = dragRef.current;
        if (!current) return;
        const last = latest.current.project.clips.length - 1;
        const to = Math.min(last, Math.max(0, Math.round(current.from + dx / STEP)));
        set({ ...current, x: dx, to });
      },
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop,
    }),
  ).current;

  // 끄는 타일이 들어갈 자리를 비워 보인다
  const shiftOf = (index: number) => {
    if (!drag || index === drag.from) return drag?.x ?? 0;
    if (index > drag.from && index <= drag.to) return -STEP;
    if (index < drag.from && index >= drag.to) return STEP;
    return 0;
  };

  return (
    <View {...pan.panHandlers}>
      <ScrollView
        horizontal
        scrollEnabled={drag === null}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.body}
      >
        {project.clips.map((clip, index) => {
          const media = project.media.find((m) => m.id === clip.mediaId)!;
          const dragging = drag?.id === clip.id;
          return (
            <Pressable
              key={clip.id}
              style={[styles.tile, { transform: [{ translateX: drag ? shiftOf(index) : 0 }] }, dragging && styles.lifted]}
              delayLongPress={HOLD_MS}
              onPress={() => onSelect(clip.id)}
              onLongPress={() => set({ id: clip.id, from: index, to: index, x: 0 })}
              // 길게 누르기만 하고 놓은 경우. 끌기가 시작될 때도 불린다
              onPressOut={() => {
                if (!moving.current) set(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={`클립 ${index + 1}`}
              accessibilityHint="길게 눌러 끌면 순서가 바뀌어요"
            >
              <Image
                source={{ uri: thumbUri(thumbAt(media, clip.start)) }}
                style={[styles.thumb, clip.id === selectedId && styles.selected]}
                resizeMethod="resize"
              />
              <Text style={styles.label}>{`${clipLength(clip).toFixed(1)}초`}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Text style={styles.hint}>길게 눌러 끌면 순서가 바뀌어요</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.sm, paddingHorizontal: space.lg },
  tile: { width: TILE, alignItems: 'center', gap: space.xs },
  lifted: { zIndex: 1, opacity: 0.85 },
  thumb: { width: TILE, height: TILE, borderRadius: radius.sm, borderWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: colors.text },
  label: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  hint: {
    marginTop: space.sm,
    paddingHorizontal: space.lg,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
});
