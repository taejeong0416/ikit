import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, ChevronRight } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { Day, Mine, Theirs, Waiting } from '../components/Chat';
import { Back, Body, kit, Pic } from '../components/kit';
import { COVERS, TOPIC_COVERS } from '../data/covers';
import {
  answerExample,
  chooseTopic,
  editScript,
  MISSED,
  opening,
  pastTalk,
  refOf,
  respond,
  SAY,
  UNKNOWN,
  type Reply,
  type Script,
  type Subject,
} from '../data/dialogs';
import { BEST } from '../data/example';
import { totalSeconds } from '../data/shoot';
import { useKeyboardInset } from '../editor/useKeyboardInset';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, outline, size, space } from '../theme';

export type Writing = { title: string; placeholder: string; text: string; onDone: (text: string) => void };
type Line = { me: string } | { reply: Reply } | { day: string };

type Props = {
  subject: Subject;
  // 대화를 열면서 바로 하는 말
  said?: string;
  // 입력창을 눌러 열었으면 바로 쓰게 한다
  typing?: boolean;
  example: boolean;
  onWrite: (writing: Writing) => void;
  onSendReply: (dealId: string, text: string) => void;
  onShoot: (script: Script) => void;
  onExample: () => void;
  onBack: () => void;
};

const THINK_MS = 1100;

export default function AssistantScreen(props: Props) {
  const { subject, said, typing = false, example, onWrite, onSendReply, onShoot, onExample, onBack } = props;
  const [lines, setLines] = useState<Line[]>(() => {
    const first: Line[] = [{ reply: opening(subject) }];
    const answer = said && respond(subject, said, null);
    if (answer) return [{ me: said }, { reply: answer }];
    const past = example && subject.kind === 'free' ? pastTalk() : [];
    if (past.length === 0) return first;
    return [{ day: '어제' }, ...past.flatMap((one): Line[] => [{ me: one.said }, { reply: one.reply }]), { day: '오늘' }, ...first];
  });
  const [opened] = useState(lines.length);
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const keyboard = useKeyboardInset();
  const logRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const lastAt = lines.length - 1;
  const last = lines[lastAt];
  const latest = 'reply' in last ? last.reply : null;
  const ref = refOf(subject);

  const say = (text: string) => {
    if (thinking) return;
    if (text === SAY.example) {
      onExample();
      return;
    }
    // 답하지 못한 말 다음에도 앞의 대본을 이어서 고친다
    const script = lines.findLast((line) => 'reply' in line && line.reply.script);
    const answer =
      respond(subject, text, script && 'reply' in script ? script.reply.script! : null) ??
      (example ? (answerExample(text) ?? MISSED) : null);
    setLines((old) => [...old, { me: text }]);
    setThinking(true);
    timer.current = setTimeout(() => {
      setThinking(false);
      setLines((old) => [...old, { reply: answer ?? { ...UNKNOWN, next: opening(subject).next } }]);
    }, THINK_MS);
  };
  const change = (part: Partial<Reply>) =>
    setLines((old) => old.map((line, i) => (i === lastAt && 'reply' in line ? { reply: { ...line.reply, ...part } } : line)));

  const send = () => {
    const text = draft.trim();
    if (text === '' || thinking) return;
    setDraft('');
    say(text);
  };

  const card = (reply: Reply, active: boolean) => {
    const { draft: letter, script, topics, rows } = reply;
    return (
      <>
        {rows && (
          <View style={[kit.card, styles.card, styles.rows]}>
            {rows.map(({ name, note, value }) => (
              <View key={name} style={styles.item}>
                <View style={styles.fill}>
                  <Body style={kit.strong}>{name}</Body>
                  <Body style={kit.sub}>{note}</Body>
                </View>
                {value && <Text style={kit.title}>{value}</Text>}
              </View>
            ))}
          </View>
        )}
        {letter !== undefined && (
          <View style={[kit.card, styles.card]}>
            <Text style={kit.sub}>AI가 쓴 답장</Text>
            <Body>{letter}</Body>
            {active && subject.kind === 'deal' && (
              <View style={styles.two}>
                <Button
                  label="고치기"
                  kind="secondary"
                  onPress={() =>
                    onWrite({ title: '답장', placeholder: '보낼 답장을 입력해요', text: letter, onDone: (text) => change({ draft: text }) })
                  }
                />
                <View style={styles.fill}>
                  <Button label="답장 보내기" onPress={() => onSendReply(subject.id, letter)} />
                </View>
              </View>
            )}
          </View>
        )}
        {script && (
          <View style={[kit.card, styles.card]}>
            <Text style={kit.sub}>{`AI가 쓴 대본, 약 ${totalSeconds(script.scenes)}초`}</Text>
            {script.scenes.map((scene, i) => (
              <View key={i} style={styles.scene}>
                <Text style={[kit.text, styles.seconds]}>{`${scene.seconds}초`}</Text>
                <View style={styles.fill}>
                  <Body>{scene.line}</Body>
                </View>
              </View>
            ))}
            {active && (
              <View style={styles.two}>
                <Button
                  label="고치기"
                  kind="secondary"
                  onPress={() =>
                    onWrite({
                      title: '대본',
                      placeholder: '한 줄에 한 장면씩 적어요',
                      text: script.scenes.map(({ line }) => line).join('\n'),
                      onDone: (text) => change({ script: editScript(script, text) }),
                    })
                  }
                />
                <View style={styles.fill}>
                  <Button label="이걸로 찍기" onPress={() => onShoot(script)} />
                </View>
              </View>
            )}
          </View>
        )}
        {topics?.map(({ title, note }) => (
          <Pressable
            key={title}
            style={({ pressed }) => [styles.topic, pressed && styles.dim]}
            onPress={() => say(chooseTopic(title))}
            disabled={!active}
            accessibilityRole="button"
          >
            <Pic cover={TOPIC_COVERS[title]} style={styles.pic} />
            <View style={styles.fill}>
              <Body style={kit.title}>{title}</Body>
              <Body style={kit.sub}>{note}</Body>
            </View>
            {active && <ChevronRight size={22} color={colors.text} />}
          </Pressable>
        ))}
      </>
    );
  };

  return (
    <View style={styles.fill} ref={keyboard.ref} onLayout={keyboard.onLayout}>
      <View style={styles.top}>
        <View style={styles.back}>
          <Back onPress={onBack} />
        </View>
        <Assistant mood={thinking ? 'think' : (latest?.mood ?? 'smile')} small />
      </View>
      <ScrollView
        ref={logRef}
        style={styles.fill}
        contentContainerStyle={styles.log}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => lines.length > 1 && logRef.current?.scrollToEnd({ animated: true })}
        accessibilityLiveRegion="polite"
      >
        {ref && (
          <View style={styles.topic}>
            {subject.kind === 'plan' && <Pic cover={COVERS[subject.reelId ?? BEST.id]} style={styles.pic} />}
            <View style={styles.fill}>
              <Text style={kit.strong}>{ref.title}</Text>
              <Text style={kit.strong}>{ref.note}</Text>
            </View>
          </View>
        )}
        {lines.map((line, i) =>
          'day' in line ? (
            <Day key={i}>{line.day}</Day>
          ) : 'me' in line ? (
            <Mine key={i} text={line.me} fresh={i >= opened} />
          ) : (
            <Theirs key={i} text={line.reply.say} mood={line.reply.mood} fresh={i >= opened}>
              {card(line.reply, i === lastAt)}
            </Theirs>
          ),
        )}
        {thinking && <Waiting />}
        {latest && latest.next.length > 0 && (
          <View style={styles.next}>
            {latest.next.map((text) => (
              <Button key={text} label={text} kind="secondary" onPress={() => say(text)} />
            ))}
          </View>
        )}
      </ScrollView>
      <View style={styles.ask}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={send}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus={typing}
          submitBehavior="submit"
          returnKeyType="send"
          maxLength={300}
          accessibilityLabel="비서에게 말하기"
        />
        <Pressable
          style={[hitArea, (draft.trim() === '' || thinking) && styles.dim]}
          onPress={send}
          disabled={draft.trim() === '' || thinking}
          accessibilityRole="button"
          accessibilityLabel="보내기"
        >
          <ArrowUp size={22} color={colors.text} />
        </Pressable>
      </View>
      {focused && keyboard.inset !== null && <View style={{ height: keyboard.inset }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { height: 76, alignItems: 'center', justifyContent: 'center' },
  back: { position: 'absolute', left: space.sm, top: 14 },
  log: { gap: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md },
  card: { padding: space.lg, gap: space.xs },
  rows: { gap: space.md },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  two: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  scene: { flexDirection: 'row', paddingVertical: space.xs },
  seconds: { width: 44, color: colors.sub },
  topic: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pic: { width: 56, height: 72 },
  // 말풍선과 왼쪽을 맞춘다
  next: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginLeft: 48 },
  dim: { opacity: disabledOpacity },
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: space.lg,
    marginTop: space.sm,
    marginBottom: space.xs,
    paddingLeft: space.sm,
    ...outline,
    ...hand.button,
  },
  input: {
    flex: 1,
    minHeight: size.hit,
    paddingHorizontal: space.sm,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
});
