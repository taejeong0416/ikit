import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, Bubble, kit, Screen, Section } from '../components/kit';
import { useToast } from '../components/Toast';
import type { Message } from '../data/example';
import type { Replies } from '../data/useReplies';
import { space } from '../theme';

type Props = { messages: Message[]; replies: Replies; onWrite: (message: Message) => void; onBack: () => void };

export default function TalkScreen({ messages, replies, onWrite, onBack }: Props) {
  const toast = useToast();
  const { written, error, write } = replies;
  useEffect(() => {
    if (!written) write();
  }, [write, written]);

  if (messages.length === 0) {
    return (
      <Screen onBack={onBack} headline={'답할 댓글이\n없어요'}>
        <Body style={styles.note}>새 댓글이 달리면 답장을 써 둘게요. 읽어 보고 보내면 돼요.</Body>
      </Screen>
    );
  }

  if (!written) {
    return (
      <Screen
        onBack={onBack}
        headline={error ? '답장을 쓰지\n못했어요' : '댓글을 읽고\n답장을 쓰고 있어요'}
        footer={error && <Button label="다시 시도" onPress={write} />}
      >
        {error && <Body style={styles.note}>{error}</Body>}
        {messages.map((m) => (
          <View key={m.id} style={styles.talk}>
            <Text style={kit.sub}>{`${m.name}, ${m.when}`}</Text>
            <Bubble>{m.text}</Bubble>
          </View>
        ))}
      </Screen>
    );
  }

  const left = messages.filter((m) => written[m.id].kind !== '스팸' && !replies.isSent(m.id));
  const praise = left.filter((m) => written[m.id].kind === '칭찬' && replies.textOf(m.id) !== '');
  const others = left.filter((m) => !praise.includes(m));
  const ready = left.filter((m) => replies.textOf(m.id) !== '').length;
  const spam = messages.filter((m) => written[m.id].kind === '스팸').length;

  const send = (...picked: Message[]) => {
    replies.send(...picked.map((m) => m.id));
    toast(picked.length > 1 ? `답장 ${picked.length}개를 보냈어요.` : '답장을 보냈어요.');
  };

  const talk = (m: Message) => {
    const reply = replies.textOf(m.id);
    return (
      <View style={styles.talk}>
        <Text style={kit.sub}>{`${m.name}, ${m.when}`}</Text>
        <Bubble>{m.text}</Bubble>
        {reply !== '' && (
          <>
            <Text style={[kit.sub, kit.right]}>{!replies.isEdited(m.id) ? 'AI가 쓴 답장' : written[m.id].reply ? '내가 고친 답장' : '내가 쓴 답장'}</Text>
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
        const answered = replies.textOf(m.id) !== '';
        const { note } = written[m.id];
        return (
          <View key={m.id} style={styles.item}>
            {talk(m)}
            {!answered && <Body style={[kit.sub, styles.note]}>{note}</Body>}
            <View style={[styles.actions, !answered && styles.start]}>
              <Button
                label={answered ? '고치기' : '직접 답하기'}
                small
                kind="secondary"
                accessibilityLabel={`${m.name} 답장 ${answered ? '고치기' : '직접 쓰기'}`}
                onPress={() => onWrite(m)}
              />
              {answered && (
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

      {spam > 0 && <Text style={[kit.sub, styles.spam]}>{`스팸 ${spam}개는 답장하지 않고 따로 모아 뒀어요.`}</Text>}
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
