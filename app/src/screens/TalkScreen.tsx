import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, Bubble, kit, Screen, Section, type Pull } from '../components/kit';
import { Stale } from '../components/NotReady';
import { useToast } from '../components/Toast';
import type { Status } from '../data/channel';
import type { Message } from '../data/example';
import { agoText } from '../data/insights';
import type { Replies } from '../data/useReplies';
import { space } from '../theme';

type Props = {
  messages: Message[];
  replies: Replies;
  // 댓글을 언제 받았는지
  status: Status;
  pull: Pull;
  onWrite: (message: Message) => void;
  onConnect: () => void;
  onRetry: () => void;
  onBack: () => void;
};

// 누가 언제 어느 릴스에 썼는지
const byLine = ({ name, at, reel }: Message) => [name, agoText(at, Date.now()), reel].filter(Boolean).join(', ');

export default function TalkScreen({ messages, replies, status, pull, onWrite, onConnect, onRetry, onBack }: Props) {
  const toast = useToast();
  const { written, waiting, error, write } = replies;
  useEffect(() => {
    write();
  }, [write]);
  const stale = <Stale status={status} what="댓글이에요" onConnect={onConnect} onRetry={onRetry} />;

  if (messages.length === 0) {
    return (
      <Screen onBack={onBack} headline={'답할 댓글이\n없어요'} pull={pull} footer={<Button label="새 댓글 확인하기" kind="secondary" onPress={pull.onRefresh} />}>
        {stale}
        <Body style={styles.note}>새 댓글이 달리면 답장을 써 둘게요. 읽어 보고 보내면 돼요.</Body>
      </Screen>
    );
  }

  if (waiting.length === messages.length) {
    return (
      <Screen
        onBack={onBack}
        headline={error ? '답장을 쓰지\n못했어요' : '댓글을 읽고\n답장을 쓰고 있어요'}
        pull={pull}
        footer={error && <Button label="다시 시도" onPress={write} />}
      >
        {stale}
        {error && <Body style={styles.note}>{error}</Body>}
        {messages.map((m) => (
          <View key={m.id} style={styles.talk}>
            <Text style={kit.sub}>{byLine(m)}</Text>
            <Bubble>{m.text}</Bubble>
          </View>
        ))}
      </Screen>
    );
  }

  const left = messages.filter((m) => written[m.id] && written[m.id].kind !== '스팸' && !replies.isSent(m.id));
  const praise = left.filter((m) => written[m.id].kind === '칭찬' && replies.textOf(m.id) !== '');
  const others = left.filter((m) => !praise.includes(m));
  const ready = left.filter((m) => replies.textOf(m.id) !== '').length;
  const spam = messages.filter((m) => written[m.id]?.kind === '스팸').length;

  const send = (...picked: Message[]) => {
    replies.send(...picked.map((m) => m.id));
    toast(picked.length > 1 ? `답장 ${picked.length}개를 보냈어요.` : '답장을 보냈어요.');
  };

  const talk = (m: Message) => {
    const reply = replies.textOf(m.id);
    return (
      <View style={styles.talk}>
        <Text style={kit.sub}>{byLine(m)}</Text>
        <Bubble>{m.text}</Bubble>
        {reply !== '' && (
          <>
            <Text style={[kit.sub, kit.right]}>{!replies.isEdited(m.id) ? 'AI가 쓴 답장' : written[m.id]?.reply ? '내가 고친 답장' : '내가 쓴 답장'}</Text>
            <Bubble mine>{reply}</Bubble>
          </>
        )}
      </View>
    );
  };

  return (
    <Screen
      onBack={onBack}
      pull={pull}
      headline={
        ready > 0
          ? `답장 *${ready}개*를\n써 뒀어요`
          : left.length + waiting.length > 0
            ? `댓글 *${left.length + waiting.length}개*가\n남았어요`
            : '답장을 모두\n보냈어요'
      }
    >
      {stale}
      {waiting.length > 0 && (
        <>
          <Section>{error ? `새 댓글 ${waiting.length}개의 답장을 쓰지 못했어요` : `새 댓글 ${waiting.length}개의 답장을 쓰고 있어요`}</Section>
          {error && <Body style={styles.note}>{error}</Body>}
          {waiting.map((m) => (
            <View key={m.id}>{talk(m)}</View>
          ))}
          {error && (
            <View style={styles.again}>
              <Button label="다시 시도" small kind="secondary" onPress={write} />
            </View>
          )}
        </>
      )}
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
  again: { alignSelf: 'flex-start', marginTop: space.md },
  start: { justifyContent: 'flex-start' },
  spam: { marginTop: space.lg },
});
