import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EllipsisVertical } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

// 내보내기 버튼을 피해 이름을 가운데 두는 좌우 여백
const NAME_SIDE = 112;

type Props = {
  name: string;
  canExport: boolean;
  onMenu: () => void;
  onExport: () => void;
};

export default function TopBar({ name, canExport, onMenu, onExport }: Props) {
  return (
    <View style={styles.bar}>
      <Pressable
        style={styles.menu}
        onPress={onMenu}
        accessibilityRole="button"
        accessibilityLabel="점검 메뉴 열기"
      >
        <EllipsisVertical size={24} color={colors.text} />
      </Pressable>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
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
  menu: hitArea,
  name: {
    position: 'absolute',
    left: NAME_SIDE,
    right: NAME_SIDE,
    textAlign: 'center',
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
  },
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
