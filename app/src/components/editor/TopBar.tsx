import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

// 내보내기 버튼을 피해 이름을 가운데 두는 좌우 여백
const NAME_SIDE = 112;

type Props = {
  name: string;
  brand: string | null;
  canExport: boolean;
  onBack: () => void;
  onExport: () => void;
};

export default function TopBar({ name, brand, canExport, onBack, onExport }: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.title}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {brand !== null && (
          <Text style={styles.brand} numberOfLines={1}>
            {`${brand} 협찬`}
          </Text>
        )}
      </View>
      <Pressable style={hitArea} onPress={onBack} accessibilityRole="button" accessibilityLabel="홈으로 돌아가기">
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
  title: { position: 'absolute', left: NAME_SIDE, right: NAME_SIDE, alignItems: 'center' },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  brand: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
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
