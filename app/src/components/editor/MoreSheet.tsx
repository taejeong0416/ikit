import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, fontSize, radius, space } from '../../theme';
import Button from '../Button';
import type { ToolGroup } from './ToolBar';
import ToolItem, { ICON_SIZE } from './ToolItem';

type Props = { title: string; groups: ToolGroup[]; onClose: () => void };

export default function MoreSheet({ title, groups, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel="도구 닫기" />
      <View style={[styles.sheet, { paddingBottom: space.lg + insets.bottom }]}>
        <Text style={styles.title}>{title}</Text>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.groups}>
          {groups.map(({ name, tools }) => (
            <View key={name} style={styles.group}>
              <Text style={styles.name} accessibilityRole="header">
                {name}
              </Text>
              <View style={styles.grid}>
                {tools.map(({ label, icon: Icon, disabled, onPress }) => (
                  <View key={label} style={styles.cell}>
                    <ToolItem
                      label={label}
                      disabled={disabled}
                      onPress={() => {
                        onClose();
                        onPress();
                      }}
                    >
                      <Icon size={ICON_SIZE} color={colors.text} />
                    </ToolItem>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
        <Button label="닫기" kind="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    padding: space.lg,
    paddingTop: space.xl,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  scroll: { maxHeight: 420, marginVertical: space.lg },
  groups: { gap: space.xl },
  group: { gap: space.sm },
  name: { color: colors.sub, fontFamily: fonts.semibold, fontSize: fontSize.small },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  cell: { width: '25%', alignItems: 'center' },
});
