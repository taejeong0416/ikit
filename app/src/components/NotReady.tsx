import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { failureNotice, noticeOf, staleText, type Connection, type Failure, type Notice, type Part, type Status } from '../data/channel';
import { colors, space } from '../theme';
import Button from './Button';
import { Body, kit, Screen } from './kit';

type Actions = { onConnect: () => void; onRetry: () => void };

const pressOf = ({ button }: Notice, { onConnect, onRetry }: Actions) => (button?.action === 'connect' ? onConnect : onRetry);

type Props = Actions & {
  connection: Exclude<Connection, { state: 'on' }>;
  name?: string;
  // 누를 것이 없을 때 대신 할 일
  onMake: () => void;
  onBack?: () => void;
};

// 인스타그램의 자료가 아직 없을 때 화면 자리에 둔다
export default function NotReady({ connection, name, onMake, onBack, ...actions }: Props) {
  const notice = noticeOf(connection);
  const { title, body, steps, button } = notice;
  return (
    <Screen name={name} onBack={onBack} headline={title}>
      <Body style={styles.body}>{body}</Body>
      {steps.map((step) => (
        <Body key={step} style={styles.step}>
          {step}
        </Body>
      ))}
      {connection.state === 'loading' && <ActivityIndicator style={styles.wait} color={colors.text} />}
      {connection.state !== 'loading' && (
        <View style={styles.button}>
          {button ? <Button label={button.label} onPress={pressOf(notice, actions)} /> : <Button label="릴스 만들기" onPress={onMake} />}
        </View>
      )}
    </Screen>
  );
}

// 화면의 한 부분만 받지 못했을 때 그 자리에 둔다
export function PartFailed({ reason, part, ...actions }: Actions & { reason: Failure; part: Part }) {
  const notice = failureNotice(reason, part);
  return (
    <View>
      <Body>{notice.body}</Body>
      {notice.button && (
        <View style={styles.small}>
          <Button label={notice.button.label} small kind="secondary" onPress={pressOf(notice, actions)} />
        </View>
      )}
    </View>
  );
}

// 받아 둔 자료를 보여 줄 때 언제 받은 것인지 적는다
export function Stale({ status, what, ...actions }: Actions & { status: Status; what: Parameters<typeof staleText>[1] }) {
  const text = staleText(status, what);
  if (!text) return null;
  const notice = status.failed && failureNotice(status.failed);
  return (
    <View style={styles.stale}>
      <Body style={kit.sub}>{text}</Body>
      {notice && notice.button && !status.loading && (
        <View style={styles.small}>
          <Button label={notice.button.label} small kind="secondary" onPress={pressOf(notice, actions)} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: space.sm, marginBottom: space.md },
  step: { marginBottom: space.sm },
  wait: { alignSelf: 'flex-start', marginTop: space.sm },
  button: { marginTop: space.md },
  small: { alignSelf: 'flex-start', marginTop: space.sm },
  stale: { marginTop: space.sm },
});
