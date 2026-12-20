import { useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Highlighter, Pencil, Timer, Trash2, type LucideIcon } from 'lucide-react-native';

import { styleOf } from '../../editor/labels';
import { captionRanges, type Caption, type Project, type Range } from '../../editor/project';
import { fontOf, TEXT_COLORS } from '../../editor/textFonts';
import { formatTime } from '../../editor/timeline';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import Button from '../Button';
import { POSITIONS, SIZES, type PanelKey } from './Panel';

const LOOKS: { key: PanelKey; label: string; valueOf: (caption: Caption) => string }[] = [
  { key: 'style', label: '모양', valueOf: (c) => styleOf(c.style).label },
  { key: 'font', label: '글꼴', valueOf: (c) => fontOf(c.font).label },
  { key: 'color', label: '색', valueOf: (c) => TEXT_COLORS.find(({ value }) => value === c.color)?.label ?? '' },
  { key: 'size', label: '크기', valueOf: (c) => SIZES.find(({ value }) => value === c.size)!.label },
  {
    key: 'position',
    label: '위치',
    valueOf: (c) => POSITIONS.find(({ value }) => value === c.position)?.label ?? '옮김',
  },
];

// 작은 미리보기 옆에 두는 자막의 모양
export function CaptionLooks({ caption, onOpen }: { caption: Caption | undefined; onOpen: (key: PanelKey) => void }) {
  return (
    <View style={styles.looks}>
      {LOOKS.map(({ key, label, valueOf }) => (
        <Pressable
          key={key}
          style={({ pressed }) => [styles.look, (!caption || pressed) && styles.dim]}
          onPress={() => onOpen(key)}
          disabled={!caption}
          accessibilityRole="button"
          accessibilityLabel={`자막 ${label}`}
          accessibilityState={{ disabled: !caption }}
        >
          <Text style={styles.lookLabel}>{label}</Text>
          {caption && (
            <Text style={styles.lookValue} numberOfLines={1}>
              {valueOf(caption)}
            </Text>
          )}
          <ChevronRight size={16} color={colors.sub} />
        </Pressable>
      ))}
    </View>
  );
}

type Props = {
  project: Project;
  selectedId: string | undefined;
  onSelect: (range: Range) => void;
  onEdit: () => void;
  onEmphasis: () => void;
  onTiming: () => void;
  onDelete: () => void;
  onAuto: () => void;
  onAdd: () => void;
};

export default function CaptionList(props: Props) {
  const { project, selectedId, onSelect, onEdit, onEmphasis, onTiming, onDelete, onAuto, onAdd } = props;
  const listRef = useRef<FlatList<Range>>(null);
  const ranges = captionRanges(project);
  const index = ranges.findIndex((range) => range.id === selectedId);
  useEffect(() => {
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0.3 });
  }, [index]);

  const action = (label: string, Icon: LucideIcon, onPress: () => void) => (
    <Pressable
      style={({ pressed }) => [styles.action, pressed && styles.dim]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`자막 ${label}`}
    >
      <Icon size={18} color={colors.text} />
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );

  return (
    <View style={styles.fill}>
      <FlatList
        ref={listRef}
        data={ranges}
        extraData={props}
        keyExtractor={(range) => range.id}
        contentContainerStyle={styles.list}
        onScrollToIndexFailed={({ index: at, averageItemLength }) =>
          listRef.current?.scrollToOffset({ offset: at * averageItemLength })
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>아직 자막이 없어요</Text>
            <Text style={styles.emptyText}>영상의 말을 받아쓰거나 직접 쓸 수 있어요.</Text>
          </View>
        }
        renderItem={({ item: range }) => {
          const { text } = project.captions.find((c) => c.id === range.id)!;
          const selected = range.id === selectedId;
          return (
            <View style={selected && styles.selected}>
              <Pressable
                style={styles.line}
                // 고른 줄을 다시 누르면 문구를 고친다
                onPress={() => (selected ? onEdit() : onSelect(range))}
                accessibilityRole="button"
                accessibilityLabel={`${formatTime(range.start)}, ${text}`}
                accessibilityState={{ selected }}
              >
                <Text style={styles.time}>{formatTime(range.start)}</Text>
                <Text style={[styles.text, selected && styles.textSelected]}>{text}</Text>
              </Pressable>
              {selected && (
                <View style={styles.actions}>
                  {action('문구', Pencil, onEdit)}
                  {action('강조', Highlighter, onEmphasis)}
                  {action('시간', Timer, onTiming)}
                  {action('삭제', Trash2, onDelete)}
                </View>
              )}
            </View>
          );
        }}
      />
      <View style={styles.foot}>
        <View style={styles.fill}>
          <Button label="자동 자막" kind="secondary" onPress={onAuto} />
        </View>
        <View style={styles.fill}>
          <Button label="직접 쓰기" kind="secondary" onPress={onAdd} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: disabledOpacity },
  looks: { flex: 1, overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.raised },
  look: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: size.hit,
    paddingLeft: space.lg,
    paddingRight: space.md,
  },
  lookLabel: { flex: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  lookValue: { flexShrink: 1, color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  list: { paddingHorizontal: space.lg, paddingVertical: space.xs },
  selected: { borderRadius: radius.md, backgroundColor: colors.high },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.hit,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  time: {
    width: 44,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
    fontVariant: ['tabular-nums'],
  },
  text: { flex: 1, color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.large, lineHeight: 24 },
  textSelected: { fontFamily: fonts.semibold },
  actions: { flexDirection: 'row', paddingHorizontal: space.sm, paddingBottom: space.xs },
  action: { ...hitArea, flex: 1, flexDirection: 'row', gap: space.sm },
  actionText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  empty: { gap: space.xs, padding: space.lg },
  emptyTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  emptyText: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
  foot: { flexDirection: 'row', gap: space.sm, padding: space.lg, paddingTop: space.sm },
});
