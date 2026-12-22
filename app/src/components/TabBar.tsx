import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, size, space } from '../theme';
import TabIcon, { type Tab } from './TabIcon';

const TABS: { key: Tab; label: string }[] = [
  { key: 'home', label: '홈' },
  { key: 'create', label: '만들기' },
  { key: 'deals', label: '협찬' },
  { key: 'stats', label: '성과' },
];

export default function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {TABS.map(({ key, label }) => {
        const selected = key === tab;
        const color = selected ? colors.text : colors.sub;
        return (
          <Pressable
            key={key}
            style={styles.item}
            onPress={() => onChange(key)}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
          >
            <TabIcon tab={key} selected={selected} />
            <Text style={[styles.label, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
  },
  item: { flex: 1, height: size.tabBar, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  label: { fontFamily: fonts.semibold, fontSize: 12 },
});
