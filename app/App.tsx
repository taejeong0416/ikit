import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';

import EditorScreen from './src/screens/EditorScreen';
import LineBreakScreen from './src/screens/LineBreakScreen';
import { colors, fonts, fontSize, hitArea, space } from './src/theme';

type Screen = 'editor' | 'linebreak';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: require('./assets/fonts/Pretendard-Regular.otf'),
    [fonts.semibold]: require('./assets/fonts/Pretendard-SemiBold.otf'),
    [fonts.bold]: require('./assets/fonts/Pretendard-Bold.otf'),
  });
  const [screen, setScreen] = useState<Screen>('editor');

  useEffect(() => {
    if (screen !== 'linebreak') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setScreen('editor');
      return true;
    });
    return () => subscription.remove();
  }, [screen]);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.blank} />;
  }

  const editing = screen === 'editor';
  return (
    <SafeAreaProvider>
      <StatusBar style={editing ? 'light' : 'dark'} />
      <SafeAreaView style={[styles.root, !editing && styles.rootLight]} edges={['top']}>
        <View style={[styles.fill, !editing && styles.hidden]}>
          <EditorScreen visible={editing} onOpenLineBreak={() => setScreen('linebreak')} />
        </View>
        {!editing && (
          <View style={styles.fill}>
            <View style={styles.backRow}>
              <Pressable
                style={styles.back}
                onPress={() => setScreen('editor')}
                accessibilityRole="button"
                accessibilityLabel="편집 화면으로 돌아가기"
              >
                <ChevronLeft size={24} color={LIGHT_TEXT} />
              </Pressable>
              <Text style={styles.backTitle}>줄바꿈 점검</Text>
            </View>
            <LineBreakScreen />
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const LIGHT_BG = '#FFFFFF';
const LIGHT_TEXT = '#141414';

const styles = StyleSheet.create({
  blank: { flex: 1, backgroundColor: colors.bg },
  root: { flex: 1, backgroundColor: colors.bg },
  rootLight: { backgroundColor: LIGHT_BG },
  fill: { flex: 1 },
  hidden: { display: 'none' },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
    backgroundColor: LIGHT_BG,
  },
  back: hitArea,
  backTitle: { color: LIGHT_TEXT, fontFamily: fonts.semibold, fontSize: fontSize.large },
});
