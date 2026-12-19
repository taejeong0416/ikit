import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  toolsFor,
  type CaptionPosition,
  type CaptionStyle,
  type Project,
  type Selection,
  type ToolKey,
} from '../../editor/project';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

const STYLES: { value: CaptionStyle; label: string }[] = [
  { value: 'box', label: '상자' },
  { value: 'outline', label: '외곽선' },
  { value: 'invert', label: '반전' },
];
const POSITIONS: { value: CaptionPosition; label: string }[] = [
  { value: 'top', label: '위' },
  { value: 'middle', label: '가운데' },
  { value: 'bottom', label: '아래' },
];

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
  const tools = toolsFor(project, selection);
  const caption =
    selection?.type === 'caption'
      ? project.clips.find((clip) => clip.id === selection.clipId)?.caption
      : undefined;

  const options =
    caption && panel === 'style'
      ? STYLES.map((o) => ({ ...o, selected: caption.style === o.value, press: () => onStyle(o.value) }))
      : caption && panel === 'position'
        ? POSITIONS.map((o) => ({ ...o, selected: caption.position === o.value, press: () => onPosition(o.value) }))
        : [];

  const pressTool = (key: ToolKey) => {
    if (key === 'style' || key === 'position') setPanel((current) => (current === key ? null : key));
    else onTool(key);
  };

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {options.map((option) => (
          <Pressable
            key={option.value}
            style={[styles.button, option.selected && styles.selected]}
            onPress={option.press}
            accessibilityRole="button"
            accessibilityState={{ selected: option.selected }}
          >
            <Text style={styles.buttonText}>{option.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.toolRow}>
        {selection?.type === 'ad' && (
          <Text style={styles.guide}>협찬 영상이라 광고 표시는 지울 수 없어요</Text>
        )}
        {tools.map((tool) => {
          const disabled = !enabled || !tool.enabled;
          const active = tool.key === panel;
          return (
            <Pressable
              key={tool.key}
              style={[styles.button, active && styles.selected, disabled && styles.disabled]}
              onPress={() => pressTool(tool.key)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityState={{ disabled, selected: active }}
            >
              <Text style={styles.buttonText}>{tool.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { height: size.optionRow + size.toolRow, backgroundColor: colors.surface },
  row: {
    height: size.optionRow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  toolRow: {
    height: size.toolRow,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  button: {
    ...hitArea,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.line,
  },
  selected: { borderColor: colors.text },
  disabled: { opacity: disabledOpacity },
  buttonText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  guide: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, textAlign: 'center' },
});
