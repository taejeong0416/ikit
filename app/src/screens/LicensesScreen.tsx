import { Fragment, useDeferredValue } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, kit, Row, Screen, Section } from '../components/kit';
import { LICENSES, nameOf, paragraphs, type License } from '../data/licenses';
import { space } from '../theme';

export function LicensesScreen({ onOpen, onBack }: { onOpen: (license: License) => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  // 줄이 많아 첫 묶음을 먼저 그려 바로 열리게 한다
  const shown = useDeferredValue(LICENSES, LICENSES.slice(0, 1));
  return (
    <Screen onBack={onBack} headline="오픈소스 라이선스">
      <Body style={[kit.sub, styles.note]}>I-KIT은 아래 글꼴과 코드를 함께 씁니다. 누르면 원문이 나옵니다.</Body>
      {shown.map(({ title, items }) => (
        <Fragment key={title}>
          <Section>{title}</Section>
          {items.map((item) => (
            <Row key={item.names[0]} title={nameOf(item)} sub={item.license} onPress={() => onOpen(item)} />
          ))}
        </Fragment>
      ))}
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

export function LicenseScreen({ license, onBack }: { license: License; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <Screen name={license.license} onBack={onBack}>
      <Text style={[kit.strong, styles.names]}>{license.names.join(', ')}</Text>
      <View style={styles.lines}>
        {paragraphs(license.text).map((line, i) => (
          <Body key={i} style={kit.sub}>
            {line}
          </Body>
        ))}
      </View>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.md },
  names: { marginTop: space.sm, marginBottom: space.lg },
  lines: { gap: space.sm },
});
