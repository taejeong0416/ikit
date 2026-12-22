import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft, Pencil, Redo2, Undo2, X, type LucideIcon } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, size, space } from '../../theme';

type RoundProps = { icon: LucideIcon; label: string; disabled?: boolean; onPress: () => void };

function Round({ icon: Icon, label, disabled = false, onPress }: RoundProps) {
  return (
    <Pressable
      style={({ pressed }) => [styles.round, (disabled || pressed) && styles.dim]}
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
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onBack: () => void;
  onRename: () => void;
  onExport: () => void;
};

export default function TopBar(props: Props) {
  const { name, due, canExport, canUndo, canRedo, onUndo, onRedo, onBack, onRename, onExport } = props;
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
      <View style={styles.steps}>
        <Round icon={Undo2} label="실행 취소" disabled={!canUndo} onPress={onUndo} />
        {canRedo && <Round icon={Redo2} label="다시 실행" onPress={onRedo} />}
      </View>
      <Pressable
        style={({ pressed }) => [styles.pill, (!canExport || pressed) && styles.dim]}
        onPress={onExport}
        disabled={!canExport}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canExport }}
      >
        <Text style={styles.pillText}>내보내기</Text>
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
        <Round icon={Undo2} label="실행 취소" disabled={!canUndo} onPress={onUndo} />
        <Round icon={Redo2} label="다시 실행" disabled={!canRedo} onPress={onRedo} />
      </View>
      {onDone && (
        <Pressable
          style={({ pressed }) => [styles.pill, pressed && styles.dim]}
          onPress={onDone}
          accessibilityRole="button"
        >
          <Text style={styles.pillText}>완료</Text>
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
  dim: { opacity: disabledOpacity },
  title: { flex: 1, minHeight: size.hit, justifyContent: 'center', paddingLeft: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { flexShrink: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  steps: { flexDirection: 'row' },
  pill: { ...hitArea, paddingHorizontal: space.lg, ...hand.small, backgroundColor: colors.text },
  pillText: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
