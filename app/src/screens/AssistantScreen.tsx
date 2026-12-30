import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, Check, ChevronRight, CircleAlert, CircleHelp } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { Mine, Theirs, Waiting } from '../components/Chat';
import Hints from '../components/Hints';
import { Back, Body, CheckLine, kit, Pic } from '../components/kit';
import Press from '../components/Press';
import { useToast } from '../components/Toast';
import { askAssistant, type Desk } from '../data/assistant';
import type { Cover } from '../data/covers';
import { toDeal, type Found } from '../data/deals';
import { chooseTopic, editScript, opening, originalOf, postOf, refOf, type Line, type Reply, type Script, type Subject } from '../data/dialogs';
import { feeOf } from '../data/example';
import { keepIn, loadMemory, saveMemory, type Keep } from '../data/memory';
import { totalSeconds } from '../data/shoot';
import { loadWritings, pastOf } from '../data/writings';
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
  // 릴스 id마다 있는 표지
  covers: Record<string, Cover>;
  onWrite: (writing: Writing) => void;
  // 협찬에서 연 대화가 아니면 dealId가 null이다. wrote는 고치기 전에 AI가 쓴 답장이다
  onSendReply: (dealId: string | null, text: string, wrote: string) => void;
  onShoot: (script: Script) => void;
  // original은 붙여 넣은 글
  onAddDeal: (deal: Found, original: string) => void;
  onBack: () => void;
};

// 붙여 넣은 제안이 길면 말풍선에는 앞부분만 보여 준다
const SHOWN_CHARS = 240;
const KEEP_AS: Record<Keep['kind'], string> = { fact: '나에 대해', rule: '협찬 기준', ref: '레퍼런스' };
const shorten = (text: string) => (text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS)}…` : text);

export default function AssistantScreen(props: Props) {
  const { subject, said, typing = false, desk, covers, onWrite, onSendReply, onShoot, onAddDeal, onBack } = props;
  const toast = useToast();
  const [lines, setLines] = useState<Line[]>(() => {
    if (typing) return [];
    return [said ? { me: said } : opening(subject, desk.posts)];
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
      const used = letter === undefined ? 0 : pastOf(loadWritings(), 'reply').length;
      setLines([...before, { me: text, auto }, { reply: { ...asked.answer, used } }]);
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

  const toEnd = () => {
    if (lines.length > 1) logRef.current?.scrollToEnd({ animated: true });
  };
  const say = (text: string) => {
    if (!thinking) ask(text, lines);
  };
  const keep = (one: Keep) => {
    const next = keepIn(loadMemory(), one);
    if (!next) {
      toast('더 적을 자리가 없어요. 비서의 기억에서 다른 것을 지워 주세요.');
      return;
    }
    saveMemory(next);
    setLines((old) => old.map((line) => ('reply' in line && line.reply.keep === one ? { reply: { ...line.reply, kept: true } } : line)));
  };
  const change = (part: Partial<Reply>) =>
    setLines((old) => old.map((line, i) => (i === lastAt && 'reply' in line ? { reply: { ...line.reply, ...part } } : line)));

  const send = () => {
    const text = draft.trim();
    if (text === '' || thinking) return;
    setDraft('');
    say(text);
  };

  const dealCard = (found: Found, original: string, against: string[] = []) => {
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
        {against.length > 0 && <Text style={[kit.strong, styles.asks]}>내 기준과 달라요</Text>}
        {against.map((text) => (
          <CheckLine key={text} icon={CircleAlert}>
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
    const { draft: letter, wrote, used = 0, script, topics, rows, deal, against, keep: noted, kept } = reply;
    return (
      <>
        {deal && dealCard(deal, originalOf(lines, at), against)}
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
            <Text style={kit.sub}>{wrote === undefined ? 'AI가 쓴 답장' : '내가 고친 답장'}</Text>
            {used > 0 && <Body style={kit.sub}>{`전에 고친 답장 ${used}개를 참고했어요`}</Body>}
            <Body>{letter}</Body>
            {active && (
              <View style={styles.two}>
                <Button
                  label="고치기"
                  kind="secondary"
                  onPress={() =>
                    onWrite({ title: '답장', placeholder: '보낼 답장을 입력해요', text: letter, onDone: (text) => change({ draft: text, wrote: wrote ?? letter }) })
                  }
                />
                <View style={styles.fill}>
                  <Button label={own ? '답장 공유하기' : '답장 보내기'} onPress={() => onSendReply(subject.kind === 'deal' ? subject.id : null, letter, wrote ?? letter)} />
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
        {noted && (
          <View style={[kit.card, styles.card]}>
            <Text style={kit.sub}>{kept ? '기억했어요. 비서의 기억에서 고칠 수 있어요' : `기억해 둘까요? ${KEEP_AS[noted.kind]}에 적어요`}</Text>
            <Body style={kit.strong}>{noted.text}</Body>
            {!kept && (
              <View style={styles.add}>
                <Button label="기억하기" kind="secondary" onPress={() => keep(noted)} />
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
            {like && covers[like] && <Pic cover={covers[like]} style={styles.pic} />}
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
        onContentSizeChange={toEnd}
        // 추천 문구나 키보드가 나와 자리가 줄어도 마지막 말이 보이게 한다
        onLayout={toEnd}
        accessibilityLiveRegion="polite"
      >
        {ref && (
          <View style={styles.topic}>
            {subject.kind === 'plan' && <Pic cover={covers[postOf(subject, desk.posts)?.id ?? '']} style={styles.pic} />}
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
      </ScrollView>
      {latest && latest.next.length > 0 && <Hints items={latest.next.map((text) => ({ text }))} onPress={say} />}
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
  dim: { opacity: disabledOpacity },
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: space.lg,
    marginTop: 2,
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
