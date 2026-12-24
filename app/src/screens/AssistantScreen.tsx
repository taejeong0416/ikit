import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, Check, ChevronRight, CircleHelp } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { Mine, Theirs, Waiting } from '../components/Chat';
import { Back, Body, CheckLine, kit, Pic } from '../components/kit';
import Press from '../components/Press';
import { useToast } from '../components/Toast';
import { askAssistant, type Desk } from '../data/assistant';
import { COVERS } from '../data/covers';
import { toDeal, type Found } from '../data/deals';
import { chooseTopic, editScript, opening, originalOf, refOf, type Line, type Reply, type Script, type Subject } from '../data/dialogs';
import { BEST, feeOf } from '../data/example';
import { totalSeconds } from '../data/shoot';
import { useKeyboardInset } from '../editor/useKeyboardInset';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, outline, size, space } from '../theme';

export type Writing = { title: string; placeholder: string; text: string; onDone: (text: string) => void };

type Props = {
  subject: Subject;
  // 대화를 열면서 바로 하는 말
  said?: string;
  // 입력창을 눌러 열었으면 빈 대화에서 바로 쓰게 한다
  typing?: boolean;
  desk: Desk;
  onWrite: (writing: Writing) => void;
  // 협찬에서 연 대화가 아니면 dealId가 null이다
  onSendReply: (dealId: string | null, text: string) => void;
  onShoot: (script: Script) => void;
  // original은 붙여 넣은 글
  onAddDeal: (deal: Found, original: string) => void;
  onBack: () => void;
};

// 붙여 넣은 제안이 길면 말풍선에는 앞부분만 보여 준다
const SHOWN_CHARS = 240;
const shorten = (text: string) => (text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS)}…` : text);

export default function AssistantScreen(props: Props) {
  const { subject, said, typing = false, desk, onWrite, onSendReply, onShoot, onAddDeal, onBack } = props;
  const toast = useToast();
  const [lines, setLines] = useState<Line[]>(() => {
    if (typing) return [];
    return [said ? { me: said } : opening(subject)];
  });
  const [opened] = useState(lines.length);
  const [thinking, setThinking] = useState(false);
  // 열면서 부탁한 말의 답을 받지 못한 이유
  const [failed, setFailed] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const keyboard = useKeyboardInset();
  const logRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const open = useRef(true);

  const lastAt = lines.length - 1;
  const last = lines.at(-1);
  const latest = last && 'reply' in last ? last.reply : null;
  const ref = refOf(subject, desk.deals, desk.posts);
  const own = subject.kind !== 'deal' || desk.deals.find(({ id }) => id === subject.id)?.own;

  // before는 이번 말을 하기 전의 대화
  const ask = async (text: string, before: Line[], auto = false) => {
    setLines([...before, { me: text, auto }]);
    setFailed(null);
    setThinking(true);
    const asked = await askAssistant(desk, subject, before, text);
    if (!open.current) return;
    setThinking(false);
    if ('answer' in asked) {
      const { draft: letter, topics, script, rows, deal } = asked.answer;
      // 카드와 그 안의 버튼이 키보드에 가리지 않게 한다
      if (letter ?? topics ?? script ?? rows ?? deal) Keyboard.dismiss();
      setLines([...before, { me: text, auto }, { reply: asked.answer }]);
    } else if (auto) setFailed(asked.error);
    else {
      setLines(before);
      setDraft((now) => now || text);
      toast(asked.error);
    }
  };
  useEffect(() => {
    open.current = true;
    const first = lines[0];
    if (first && 'me' in first) ask(first.me, [], first.auto);
    return () => {
      open.current = false;
    };
  }, []);

  const say = (text: string) => {
    if (!thinking) ask(text, lines);
  };
  const change = (part: Partial<Reply>) =>
    setLines((old) => old.map((line, i) => (i === lastAt && 'reply' in line ? { reply: { ...line.reply, ...part } } : line)));

  const send = () => {
    const text = draft.trim();
    if (text === '' || thinking) return;
    setDraft('');
    say(text);
  };

  const dealCard = (found: Found, original: string) => {
    const deal = toDeal(found);
    return (
      <View style={[kit.card, styles.card]}>
        <Body style={kit.title}>{deal.brand}</Body>
        <Body style={kit.sub}>{`${feeOf(deal)}, ${deal.work}`}</Body>
        <Body style={kit.strong}>{deal.due}</Body>
        {deal.facts.map((text) => (
          <CheckLine key={text} icon={Check}>
            {text}
          </CheckLine>
        ))}
        {deal.asks.length > 0 && <Text style={[kit.strong, styles.asks]}>안 적혀 있어요</Text>}
        {deal.asks.map((text) => (
          <CheckLine key={text} icon={CircleHelp}>
            {text}
          </CheckLine>
        ))}
        <View style={styles.add}>
          <Button label="협찬에 넣기" onPress={() => onAddDeal(found, original)} />
        </View>
      </View>
    );
  };

  const card = (reply: Reply, at: number) => {
    const active = at === lastAt;
    const { draft: letter, script, topics, rows, deal } = reply;
    return (
      <>
        {deal && dealCard(deal, originalOf(lines, at))}
        {rows && (
          <View style={[kit.card, styles.card, styles.rows]}>
            {rows.map(({ name, note, value }) => (
              <View key={`${name}${note}`} style={styles.item}>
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
            {active && (
              <View style={styles.two}>
                <Button
                  label="고치기"
                  kind="secondary"
                  onPress={() =>
                    onWrite({ title: '답장', placeholder: '보낼 답장을 입력해요', text: letter, onDone: (text) => change({ draft: text }) })
                  }
                />
                <View style={styles.fill}>
                  <Button label={own ? '답장 공유하기' : '답장 보내기'} onPress={() => onSendReply(subject.kind === 'deal' ? subject.id : null, letter)} />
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
        {topics?.map(({ title, note, like }) => (
          <Press
            card
            key={title}
            style={styles.topic}
            onPress={() => say(chooseTopic(title))}
            disabled={!active}
            accessibilityRole="button"
          >
            {like && COVERS[like] && <Pic cover={COVERS[like]} style={styles.pic} />}
            <View style={styles.fill}>
              <Body style={kit.title}>{title}</Body>
              <Body style={kit.sub}>{note}</Body>
            </View>
            {active && <ChevronRight size={22} color={colors.text} />}
          </Press>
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
        <Assistant mood={thinking ? 'think' : (latest?.mood ?? 'smile')} asking={latest?.say.endsWith('?')} small />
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
          'me' in line ? (
            !line.auto && <Mine key={i} text={shorten(line.me)} fresh={i >= opened} />
          ) : (
            <Theirs key={i} text={line.reply.say} mood={line.reply.mood} fresh={i >= opened}>
              {card(line.reply, i)}
            </Theirs>
          ),
        )}
        {thinking && <Waiting />}
        {failed && (
          <Theirs text={failed} mood="worry" fresh>
            <View style={styles.retry}>
              <Button label="다시 시도" kind="secondary" onPress={() => last && 'me' in last && ask(last.me, lines.slice(0, -1), true)} />
            </View>
          </Theirs>
        )}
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
          multiline
          submitBehavior="submit"
          returnKeyType="send"
          maxLength={3000}
          placeholder="메시지"
          placeholderTextColor={colors.sub}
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
  asks: { marginTop: space.sm },
  add: { marginTop: space.md },
  retry: { alignSelf: 'flex-start' },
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
    // 다섯 줄까지 늘어나고 그 뒤로는 안에서 스크롤한다
    maxHeight: 132,
    paddingHorizontal: space.sm,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
});
