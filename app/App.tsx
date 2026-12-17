import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import ExportScreen from './src/screens/ExportScreen';
import LineBreakScreen from './src/screens/LineBreakScreen';

type Tab = 'linebreak' | 'export';

const TABS: { key: Tab; label: string }[] = [
  { key: 'linebreak', label: '줄바꿈' },
  { key: 'export', label: '영상 내보내기' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('linebreak');

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top']}>
        <View style={styles.tabs}>
          {TABS.map(({ key, label }) => (
            <Pressable
              key={key}
              style={[styles.tab, tab === key && styles.tabActive]}
              onPress={() => setTab(key)}
            >
              <Text style={styles.tabText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.screen, tab !== 'linebreak' && styles.hidden]}>
          <LineBreakScreen />
        </View>
        <View style={[styles.screen, tab !== 'export' && styles.hidden]}>
          <ExportScreen />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff' },
  tabs: { flexDirection: 'row', gap: 8, padding: 8 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  tabActive: { backgroundColor: '#cfe3ff' },
  tabText: { fontSize: 15 },
  screen: { flex: 1 },
  hidden: { display: 'none' },
});
