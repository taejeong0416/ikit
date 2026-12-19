import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EllipsisVertical } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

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
        style={[styles.export, !canExport && styles.disabled]}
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

const styles = StyleSheet.create({
  bar: {
    height: size.topBar,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
  },
  menu: hitArea,
  name: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
  },
  export: {
    ...hitArea,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  exportText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.body },
  disabled: { opacity: disabledOpacity },
});
