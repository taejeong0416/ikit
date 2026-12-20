import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BriefcaseBusiness, ChartNoAxesColumn, ListChecks, MessageSquare, SquarePlus, type LucideIcon } from 'lucide-react-native';

import { colors, fonts, size, space } from '../theme';

export type Tab = 'today' | 'deals' | 'create' | 'talk' | 'stats';

const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: 'today', label: '오늘', icon: ListChecks },
  { key: 'deals', label: '협찬', icon: BriefcaseBusiness },
  { key: 'create', label: '만들기', icon: SquarePlus },
  { key: 'talk', label: '소통', icon: MessageSquare },
  { key: 'stats', label: '성과', icon: ChartNoAxesColumn },
];

export default function TabBar({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {TABS.map(({ key, label, icon: Icon }) => {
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
            <Icon size={24} color={color} strokeWidth={selected ? 2.4 : 1.8} />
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
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
    backgroundColor: colors.bg,
  },
  item: { flex: 1, height: size.tabBar, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  label: { fontFamily: fonts.semibold, fontSize: 12 },
});
