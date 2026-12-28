import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, kit, Screen, Section } from '../components/kit';
import type { Legal } from '../data/legal';
import { space } from '../theme';

export default function LegalScreen({ legal, onBack }: { legal: Legal; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Screen onBack={onBack} headline={legal.title}>
      <Body style={[kit.sub, styles.note]}>{legal.note}</Body>
      {legal.parts.map(({ title, lines }) => (
        <View key={title}>
          <Section>{title}</Section>
          {lines.map((line) => (
            <Body key={line} style={styles.line}>
              {line}
            </Body>
          ))}
        </View>
      ))}
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.md },
  line: { marginBottom: space.sm },
});
