import { useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, List } from 'lucide-react-native';

import { captionBeside, captionRanges, type Project, type Range } from '../../editor/project';
import { formatTime } from '../../editor/timeline';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import Button from '../Button';
import SourceSearch from './SourceSearch';

type BarProps = {
  project: Project;
  time: number;
  selectedId: string | undefined;
  onSelect: (range: Range) => void;
  onOpen: () => void;
};

// 큰 영상 아래에서 앞뒤 자막으로 오가는 줄
export function CaptionBar({ project, time, selectedId, onSelect, onOpen }: BarProps) {
  const ranges = captionRanges(project);
  const index = ranges.findIndex((range) => range.id === selectedId);
  const text = project.captions.find((c) => c.id === selectedId)?.text;
  // 고른 자막이 있으면 그 자막의 앞뒤로 간다
  const at = index < 0 ? time : ranges[index].start;
  const arrow = (label: string, Icon: typeof ChevronLeft, range: Range | undefined) => (
    <Pressable
      style={({ pressed }) => [hitArea, (!range || pressed) && styles.dim]}
      onPress={() => range && onSelect(range)}
      disabled={!range}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !range }}
    >
      <Icon size={24} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={styles.bar}>
      {arrow('이전 자막', ChevronLeft, captionBeside(project, at, -1))}
      <Pressable
        style={({ pressed }) => [styles.now, pressed && styles.dim]}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`전체 자막 열기, ${text ?? '자막이 없는 장면'}`}
      >
        <Text style={[styles.nowText, !text && styles.nowEmpty]} numberOfLines={1}>
          {text?.replace(/\s+/g, ' ') ?? '자막이 없는 장면'}
        </Text>
        <Text style={styles.count}>{index < 0 ? `${ranges.length}개` : `${index + 1}/${ranges.length}`}</Text>
        <List size={20} color={colors.text} />
      </Pressable>
      {arrow('다음 자막', ChevronRight, captionBeside(project, at, 1))}
    </View>
  );
}

type SheetProps = {
  project: Project;
  selectedId: string | undefined;
  onSelect: (range: Range) => void;
  onAuto: () => void;
  onAdd: () => void;
  onClose: () => void;
};

export function CaptionSheet({ project, selectedId, onSelect, onAuto, onAdd, onClose }: SheetProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 처음 열 때만 고른 줄로 간다
  const placed = useRef(false);
  const lines = captionRanges(project).map((range) => ({
    range,
    label: project.captions.find((c) => c.id === range.id)!.text,
    group: '',
  }));
  return (
    <SourceSearch
      title="전체 자막"
      items={lines}
      groups={[]}
      placeholder="자막 문구로 찾기"
      emptyText={lines.length === 0 ? '아직 자막이 없어요.' : '맞는 자막이 없어요. 다른 낱말로 찾아 보세요.'}
      scrollRef={scrollRef}
      footer={
        <View style={styles.foot}>
          <View style={styles.fill}>
            <Button label="자동 자막" kind="secondary" onPress={onAuto} />
          </View>
          <View style={styles.fill}>
            <Button label="직접 쓰기" kind="secondary" onPress={onAdd} />
          </View>
        </View>
      }
      onClose={onClose}
    >
      {(found) =>
        found.map(({ range, label }) => {
          const selected = range.id === selectedId;
          return (
            <Pressable
              key={range.id}
              style={({ pressed }) => [styles.line, selected && styles.selected, pressed && styles.dim]}
              onLayout={(e) => {
                if (!selected || placed.current) return;
                placed.current = true;
                scrollRef.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - size.hit), animated: false });
              }}
              onPress={() => onSelect(range)}
              accessibilityRole="button"
              accessibilityLabel={`${formatTime(range.start)}, ${label}`}
              accessibilityState={{ selected }}
            >
              <Text style={styles.time}>{formatTime(range.start)}</Text>
              <Text style={[styles.text, selected && styles.textSelected]}>{label}</Text>
            </Pressable>
          );
        })
      }
    </SourceSearch>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: disabledOpacity },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs },
  now: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: size.hit,
    paddingHorizontal: space.lg,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  nowText: { flex: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  nowEmpty: { color: colors.sub, fontFamily: fonts.regular },
  count: {
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
    fontVariant: ['tabular-nums'],
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.hit,
    marginHorizontal: space.sm,
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    borderRadius: radius.sm,
  },
  selected: { backgroundColor: colors.high },
  time: {
    width: 44,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
    fontVariant: ['tabular-nums'],
  },
  text: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.large, lineHeight: 24 },
  textSelected: { fontFamily: fonts.semibold },
  foot: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.sm },
});
