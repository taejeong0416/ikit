import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { noticeOf, type Connection } from '../data/channel';
import { colors, space } from '../theme';
import Button from './Button';
import { Body, Screen } from './kit';

type Props = {
  connection: Exclude<Connection, { state: 'on' }>;
  name?: string;
  onConnect: () => void;
  onRetry: () => void;
  onBack?: () => void;
};

// 인스타그램의 자료가 아직 없을 때 화면 자리에 둔다
export default function NotReady({ connection, name, onConnect, onRetry, onBack }: Props) {
  const { title, body, steps, button } = noticeOf(connection);
  return (
    <Screen name={name} onBack={onBack} headline={title}>
      <Body style={styles.body}>{body}</Body>
      {steps.map((step) => (
        <Body key={step} style={styles.step}>
          {step}
        </Body>
      ))}
      {connection.state === 'loading' && <ActivityIndicator style={styles.wait} color={colors.text} />}
      {button && (
        <View style={styles.button}>
          <Button label={button.label} onPress={button.action === 'connect' ? onConnect : onRetry} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: space.sm, marginBottom: space.md },
  step: { marginBottom: space.sm },
  wait: { alignSelf: 'flex-start', marginTop: space.sm },
  button: { marginTop: space.md },
});
