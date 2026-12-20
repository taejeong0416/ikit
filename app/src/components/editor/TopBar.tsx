import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, Pencil, Redo2, Undo2, X, type LucideIcon } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type RoundProps = { icon: LucideIcon; label: string; bare?: boolean; disabled?: boolean; onPress: () => void };

function Round({ icon: Icon, label, bare = false, disabled = false, onPress }: RoundProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.round, !bare && styles.filled, (disabled || pressed) && styles.dim]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
}

type Props = {
  name: string;
  // 협찬과 연결된 릴스면 게시 마감
  due: string | null;
  canExport: boolean;
  onBack: () => void;
  onRename: () => void;
  onExport: () => void;
};

export default function TopBar({ name, due, canExport, onBack, onRename, onExport }: Props) {
  return (
    <View style={styles.bar}>
      <Round icon={ChevronLeft} label="편집 마치기" onPress={onBack} />
      <Pressable
        style={styles.title}
        onPress={onRename}
        accessibilityRole="button"
        accessibilityLabel={`${name}, 이름 바꾸기`}
      >
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Pencil size={14} color={colors.sub} />
        </View>
        {due !== null && (
          <Text style={styles.sub} numberOfLines={1}>
            {due}
          </Text>
        )}
      </Pressable>
      <Pressable
        style={({ pressed }) => [styles.pill, styles.export, (!canExport || pressed) && styles.dim]}
        onPress={onExport}
        disabled={!canExport}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canExport }}
      >
        <Text style={styles.exportText}>내보내기</Text>
      </Pressable>
    </View>
  );
}

type ToolProps = {
  title: string;
  sub?: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClose: () => void;
  // 아래쪽에 완료 버튼이 있는 화면에서는 넣지 않는다
  onDone?: () => void;
};

// 첫 화면에서 연 도구 화면의 위쪽 줄
export function ToolTopBar({ title, sub, canUndo, canRedo, onUndo, onRedo, onClose, onDone }: ToolProps) {
  return (
    <View style={styles.bar}>
      <Round icon={X} label="닫기" onPress={onClose} />
      <View style={styles.title}>
        <Text style={styles.name} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
        {sub && (
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        )}
      </View>
      <View style={styles.steps}>
        <Round icon={Undo2} label="실행 취소" bare disabled={!canUndo} onPress={onUndo} />
        <Round icon={Redo2} label="다시 실행" bare disabled={!canRedo} onPress={onRedo} />
      </View>
      {onDone && (
        <Pressable
          style={({ pressed }) => [styles.pill, styles.done, pressed && styles.dim]}
          onPress={onDone}
          accessibilityRole="button"
        >
          <Text style={styles.doneText}>완료</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: size.topBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  round: { ...hitArea, borderRadius: size.hit / 2 },
  filled: { backgroundColor: colors.raised },
  dim: { opacity: disabledOpacity },
  title: { flex: 1, minHeight: size.hit, justifyContent: 'center', paddingLeft: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { flexShrink: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  steps: { flexDirection: 'row' },
  pill: { ...hitArea, paddingHorizontal: space.lg, borderRadius: radius.full },
  export: { backgroundColor: colors.accent },
  exportText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.body },
  done: { backgroundColor: colors.text },
  doneText: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
