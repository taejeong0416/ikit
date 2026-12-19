import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowLeft,
  ArrowRight,
  Captions,
  ChevronLeft,
  Film,
  MoveVertical,
  Pencil,
  Trash2,
  Type,
  type LucideIcon,
} from 'lucide-react-native';

import {
  toolsFor,
  type CaptionPosition,
  type CaptionStyle,
  type Project,
  type Selection,
  type ToolKey,
} from '../../editor/project';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

const ICON_SIZE = 24;

const TOOL_ICONS: Record<ToolKey, LucideIcon> = {
  caption: Captions,
  clip: Film,
  forward: ArrowLeft,
  backward: ArrowRight,
  delete: Trash2,
  text: Pencil,
  style: Type,
  position: MoveVertical,
};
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
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

type Props = {
  project: Project;
  selection: Selection;
  enabled: boolean;
  onTool: (key: ToolKey) => void;
  onStyle: (style: CaptionStyle) => void;
  onPosition: (position: CaptionPosition) => void;
};

// 선택이 바뀌면 key로 다시 마운트해 열린 고르기 줄을 닫는다
export default function ToolBar({ project, selection, enabled, onTool, onStyle, onPosition }: Props) {
  const [panel, setPanel] = useState<'style' | 'position' | null>(null);
  const caption =
    selection?.type === 'caption'
      ? project.clips.find((clip) => clip.id === selection.clipId)?.caption
      : undefined;

  if (selection?.type === 'ad') {
    return (
      <View style={styles.row}>
        <Text style={styles.guide}>협찬 영상이라 광고 표시는 지울 수 없어요</Text>
      </View>
    );
  }

  if (caption && panel) {
    return (
      <View style={styles.row}>
        <Pressable
          style={[hitArea, !enabled && styles.disabled]}
          onPress={() => setPanel(null)}
          disabled={!enabled}
          accessibilityState={{ disabled: !enabled }}
          accessibilityRole="button"
          accessibilityLabel="자막 도구로 돌아가기"
        >
          <ChevronLeft size={ICON_SIZE} color={colors.text} />
        </Pressable>
        {panel === 'style'
          ? STYLES.map(({ value, label }) => (
              <Item
                key={value}
                label={label}
                selected={caption.style === value}
                disabled={!enabled}
                onPress={() => onStyle(value)}
              >
                <Text style={[styles.sample, SAMPLE_STYLES[value]]}>가나</Text>
              </Item>
            ))
          : POSITIONS.map(({ value, label, icon: Icon }) => (
              <Item
                key={value}
                label={label}
                selected={caption.position === value}
                disabled={!enabled}
                onPress={() => onPosition(value)}
              >
                <Icon size={ICON_SIZE} color={colors.text} />
              </Item>
            ))}
        <View style={styles.balance} />
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {toolsFor(project, selection).map((tool) => {
        const Icon = TOOL_ICONS[tool.key];
        const { key } = tool;
        return (
          <Item
            key={key}
            label={tool.label}
            disabled={!enabled || !tool.enabled}
            onPress={() => (key === 'style' || key === 'position' ? setPanel(key) : onTool(key))}
          >
            <Icon size={ICON_SIZE} color={colors.text} />
          </Item>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: size.toolRow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    backgroundColor: colors.bg,
  },
  item: {
    width: 76,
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
  balance: { width: size.hit },
  sample: {
    height: ICON_SIZE,
    paddingHorizontal: space.xs,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
    lineHeight: ICON_SIZE,
    color: colors.onAccent,
  },
  guide: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, textAlign: 'center' },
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
