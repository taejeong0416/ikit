import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp } from 'lucide-react-native';

import { Body, kit, Screen } from '../components/kit';
import type { Legal } from '../data/legal';
import { colors, size, space } from '../theme';

// 절 제목을 눌러 펼친다. 첫 절은 펼쳐 둔다
export default function LegalScreen({ legal, onBack }: { legal: Legal; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState([legal.parts[0].title]);
  const toggle = (title: string) => setOpen(open.includes(title) ? open.filter((one) => one !== title) : [...open, title]);
  return (
    <Screen onBack={onBack} headline={legal.title}>
      <Body style={[kit.sub, styles.note]}>{legal.note}</Body>
      {legal.parts.map(({ title, lines }) => {
        const on = open.includes(title);
        const Icon = on ? ChevronUp : ChevronDown;
        return (
          <View key={title}>
            <Pressable style={styles.head} onPress={() => toggle(title)} accessibilityRole="button" accessibilityState={{ expanded: on }}>
              <Text style={[kit.strong, styles.fill]}>{title}</Text>
              <Icon size={20} color={colors.sub} />
            </Pressable>
            {on && (
              <View style={styles.lines}>
                {lines.map((line) => (
                  <Body key={line}>{line}</Body>
                ))}
              </View>
            )}
          </View>
        );
      })}
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  note: { marginTop: space.md, marginBottom: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.cta },
  lines: { gap: space.sm, paddingBottom: space.lg },
});
