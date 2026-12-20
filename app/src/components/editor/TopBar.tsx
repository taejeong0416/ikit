import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronLeft, Pencil } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

// 내보내기 버튼을 피해 이름을 가운데 두는 좌우 여백
const NAME_SIDE = 112;

type Props = {
  name: string;
  // 협찬과 연결된 릴스면 게시 마감
  deal: string | null;
  canExport: boolean;
  onBack: () => void;
  onDeal: () => void;
  onRename: () => void;
  onExport: () => void;
};

export default function TopBar({ name, deal, canExport, onBack, onDeal, onRename, onExport }: Props) {
  return (
    <View style={styles.bar}>
      <Pressable
        style={styles.title}
        onPress={deal === null ? onRename : onDeal}
        accessibilityRole="button"
        accessibilityLabel={deal === null ? `${name}, 이름 바꾸기` : `${name}, ${deal}, 협찬 가이드 보기`}
      >
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          {deal === null && <Pencil size={14} color={colors.sub} />}
        </View>
        {deal !== null && (
          <View style={styles.deal}>
            <Text style={styles.dealText} numberOfLines={1}>
              {deal}
            </Text>
            <ChevronDown size={14} color={colors.sub} />
          </View>
        )}
      </Pressable>
      <Pressable style={hitArea} onPress={onBack} accessibilityRole="button" accessibilityLabel="편집 마치기">
        <ChevronLeft size={28} color={colors.text} />
      </Pressable>
      <Pressable
        style={[styles.exportHit, !canExport && styles.disabled]}
        onPress={onExport}
        disabled={!canExport}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canExport }}
      >
        <View style={styles.export}>
          <Text style={styles.exportText}>내보내기</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: size.topBar,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.sm,
  },
  title: {
    position: 'absolute',
    left: NAME_SIDE,
    right: NAME_SIDE,
    height: size.topBar,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  name: { flexShrink: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  deal: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  dealText: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  exportHit: { ...hitArea, paddingHorizontal: space.sm },
  export: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  exportText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.body },
  disabled: { opacity: disabledOpacity },
});
