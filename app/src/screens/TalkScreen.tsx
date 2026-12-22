import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Bubble, kit, Screen, Section } from '../components/kit';
import { useToast } from '../components/Toast';
import { MESSAGES, type Message } from '../data/example';
import type { Replies } from '../data/useReplies';
import { space } from '../theme';

type Props = { replies: Replies; onWrite: (message: Message) => void; onBack: () => void };

export default function TalkScreen({ replies, onWrite, onBack }: Props) {
  const toast = useToast();
  const left = MESSAGES.filter((m) => m.kind !== '스팸' && !replies.isSent(m.id));
  const praise = left.filter((m) => m.kind === '칭찬' && m.reply);
  const others = left.filter((m) => !praise.includes(m));
  const ready = left.filter((m) => m.reply).length;
  const spam = MESSAGES.filter((m) => m.kind === '스팸').length;

  const send = (...messages: Message[]) => {
    replies.send(...messages.map((m) => m.id));
    toast(messages.length > 1 ? `답장 ${messages.length}개를 보냈어요.` : '답장을 보냈어요.');
  };

  const talk = (m: Message) => {
    const reply = replies.textOf(m.id, m.reply);
    return (
      <View style={styles.talk}>
        <Text style={kit.sub}>{`${m.name}, ${m.when}`}</Text>
        <Bubble>{m.text}</Bubble>
        {reply !== '' && (
          <>
            <Text style={[kit.sub, kit.right]}>{!replies.isEdited(m.id) ? 'AI가 쓴 답장' : m.reply ? '내가 고친 답장' : '내가 쓴 답장'}</Text>
            <Bubble mine>{reply}</Bubble>
          </>
        )}
      </View>
    );
  };

  return (
    <Screen
      onBack={onBack}
      headline={
        ready > 0 ? `답장 *${ready}개*를\n써 뒀어요` : left.length > 0 ? `댓글 *${left.length}개*가\n남았어요` : '답장을 모두\n보냈어요'
      }
    >
      {praise.length > 0 && (
        <>
          <Section>칭찬 댓글은 한 번에 보내요</Section>
          {praise.map((m) => (
            <View key={m.id}>{talk(m)}</View>
          ))}
          <View style={styles.all}>
            <Button label={`${praise.length}개 모두 보내기`} onPress={() => send(...praise)} />
          </View>
        </>
      )}

      {others.length > 0 && <Section>하나씩 확인해요</Section>}
      {others.map((m) => {
        const written = replies.textOf(m.id, m.reply) !== '';
        return (
          <View key={m.id} style={styles.item}>
            {talk(m)}
            {m.note && !written && <Text style={[kit.sub, styles.note]}>{m.note}</Text>}
            <View style={[styles.actions, !written && styles.start]}>
              <Button
                label={written ? '고치기' : '직접 답하기'}
                small
                kind="secondary"
                accessibilityLabel={`${m.name} 답장 ${written ? '고치기' : '직접 쓰기'}`}
                onPress={() => onWrite(m)}
              />
              {written && (
                <Button
                  label="보내기"
                  small
                  accessibilityLabel={`${m.name} 답장 보내기`}
                  onPress={() => send(m)}
                />
              )}
            </View>
          </View>
        );
      })}

      <Text style={[kit.sub, styles.spam]}>{`스팸 ${spam}개는 답장하지 않고 따로 모아 뒀어요.`}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  talk: { gap: space.sm, marginTop: space.md },
  all: { marginTop: space.lg },
  item: { marginBottom: space.md },
  note: { marginTop: space.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm, marginTop: space.md },
  start: { justifyContent: 'flex-start' },
  spam: { marginTop: space.lg },
});
