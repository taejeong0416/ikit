import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  ALargeSmall,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  Captions,
  CheckCheck,
  ChevronLeft,
  Film,
  FoldHorizontal,
  MoveVertical,
  Pencil,
  SplitSquareHorizontal,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react-native';

import type {
  CaptionLook,
  CaptionPosition,
  CaptionSize,
  CaptionStyle,
  Project,
  Selection,
} from '../../editor/project';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

const ICON_SIZE = 24;

export type ToolKey =
  | 'split'
  | 'merge'
  | 'cutStart'
  | 'cutEnd'
  | 'addCaption'
  | 'addVideo'
  | 'mute'
  | 'forward'
  | 'backward'
  | 'delete'
  | 'text'
  | 'applyAll';

const STYLES: { value: CaptionStyle; label: string }[] = [
  { value: 'box', label: '상자' },
  { value: 'outline', label: '외곽선' },
  { value: 'invert', label: '반전' },
];
const POSITIONS: { value: CaptionPosition; label: string; icon: LucideIcon }[] = [
  { value: 'top', label: '위', icon: AlignVerticalJustifyStart },
  { value: 'middle', label: '가운데', icon: AlignVerticalJustifyCenter },
  { value: 'bottom', label: '아래', icon: AlignVerticalJustifyEnd },
];

const SIZES: { value: CaptionSize; label: string; sample: number }[] = [
  { value: 'small', label: '작게', sample: 13 },
  { value: 'medium', label: '보통', sample: 17 },
  { value: 'large', label: '크게', sample: 22 },
];

type ItemProps = {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
};

function Item({ label, selected = false, disabled = false, onPress, children }: ItemProps) {
  return (
    <Pressable
      style={[styles.item, selected && styles.selected, disabled && styles.disabled]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
    >
      {children}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

type Props = {
  project: Project;
  selection: Selection;
  can: { split: boolean; cutStart: boolean; cutEnd: boolean };
  // 재생선이 자막 위에 있는지
  onCaption: boolean;
  onTool: (key: ToolKey) => void;
  onLook: (patch: Partial<CaptionLook>) => void;
};

// 선택이 바뀌면 key로 다시 마운트해 열린 고르기 줄을 닫는다
export default function ToolBar({ project, selection, can, onCaption, onTool, onLook }: Props) {
  const [panel, setPanel] = useState<'style' | 'size' | 'position' | null>(null);

  const tool = (key: ToolKey, label: string, Icon: LucideIcon, disabled = false) => (
    <Item key={key} label={label} disabled={disabled} onPress={() => onTool(key)}>
      <Icon size={ICON_SIZE} color={colors.text} />
    </Item>
  );

  const caption = selection?.type === 'caption' ? project.captions.find((c) => c.id === selection.id) : undefined;
  if (caption && panel) {
    return (
      <View style={styles.row}>
        <Pressable
          style={hitArea}
          onPress={() => setPanel(null)}
          accessibilityRole="button"
          accessibilityLabel="자막 도구로 돌아가기"
        >
          <ChevronLeft size={ICON_SIZE} color={colors.text} />
        </Pressable>
        {panel === 'style' &&
          STYLES.map(({ value, label }) => (
            <Item key={value} label={label} selected={caption.style === value} onPress={() => onLook({ style: value })}>
              <Text style={[styles.sample, SAMPLE_STYLES[value]]}>가나</Text>
            </Item>
          ))}
        {panel === 'size' &&
          SIZES.map(({ value, label, sample }) => (
            <Item key={value} label={label} selected={caption.size === value} onPress={() => onLook({ size: value })}>
              <Text style={[styles.sample, { fontSize: sample }]}>가</Text>
            </Item>
          ))}
        {panel === 'position' &&
          POSITIONS.map(({ value, label, icon: Icon }) => (
            <Item
              key={value}
              label={label}
              selected={caption.position === value}
              onPress={() => onLook({ position: value })}
            >
              <Icon size={ICON_SIZE} color={colors.text} />
            </Item>
          ))}
        {panel !== 'position' && tool('applyAll', '모두 적용', CheckCheck, project.captions.length < 2)}
      </View>
    );
  }
  if (caption) {
    return (
      <View style={styles.row}>
        {tool('text', '문구', Pencil)}
        <Item label="스타일" onPress={() => setPanel('style')}>
          <Type size={ICON_SIZE} color={colors.text} />
        </Item>
        <Item label="크기" onPress={() => setPanel('size')}>
          <ALargeSmall size={ICON_SIZE} color={colors.text} />
        </Item>
        <Item label="위치" onPress={() => setPanel('position')}>
          <MoveVertical size={ICON_SIZE} color={colors.text} />
        </Item>
        {tool('delete', '삭제', Trash2)}
      </View>
    );
  }

  // 이어지지 않는 클립이면 누를 때 이유를 알린다
  const merge = tool('merge', '합치기', FoldHorizontal, project.clips.length === 1);
  const index = selection?.type === 'clip' ? project.clips.findIndex((c) => c.id === selection.id) : -1;
  if (index >= 0) {
    const { muted } = project.clips[index];
    return (
      <View style={styles.row}>
        {tool('split', '나누기', SplitSquareHorizontal, !can.split)}
        {merge}
        {tool('mute', muted ? '소리 켜기' : '소리 끄기', muted ? Volume2 : VolumeX)}
        {tool('forward', '앞으로', ArrowLeft, index === 0)}
        {tool('backward', '뒤로', ArrowRight, index === project.clips.length - 1)}
        {tool('delete', '삭제', Trash2, project.clips.length === 1)}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {tool('split', '나누기', SplitSquareHorizontal, !can.split)}
      {tool('cutStart', '앞 지우기', ArrowLeftToLine, !can.cutStart)}
      {tool('cutEnd', '뒤 지우기', ArrowRightToLine, !can.cutEnd)}
      {merge}
      {tool('addCaption', onCaption ? '자막 수정' : '자막 추가', Captions)}
      {tool('addVideo', '영상 추가', Film)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: size.toolRow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    backgroundColor: colors.bg,
  },
  item: {
    flex: 1,
    maxWidth: 72,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.text },
  disabled: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small },
  sample: {
    height: ICON_SIZE,
    paddingHorizontal: space.xs,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
    lineHeight: ICON_SIZE,
    color: colors.onAccent,
  },
});

const SAMPLE_STYLES = StyleSheet.create({
  box: { backgroundColor: colors.line },
  outline: {
    backgroundColor: colors.sample,
    textShadowColor: colors.bg,
    textShadowRadius: 4,
    textShadowOffset: { width: 0, height: 0 },
  },
  invert: { color: colors.bg, backgroundColor: colors.text },
});
