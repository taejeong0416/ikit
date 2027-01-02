import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, Check, ChevronRight, CircleAlert, CircleHelp, X } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { Mine, Theirs, Waiting } from '../components/Chat';
import Hints from '../components/Hints';
import { Back, Body, CheckLine, kit, Pic } from '../components/kit';
import Press from '../components/Press';
import { useToast } from '../components/Toast';
import { askAssistant, type Desk } from '../data/assistant';
import type { Cover } from '../data/covers';
import { changesOf, conditionsOf, isSameBrand, mergeDeal, toDeal, type Again, type Found, type SavedDeal } from '../data/deals';
import { chooseTopic, dealIdOf, editScript, isExampleTalk, letterOf, namedIn, opening, originalOf, postOf, refOf, type Letter, type Line, type Reply, type Script, type Subject } from '../data/dialogs';
import { feeOf } from '../data/example';
import { totalSeconds } from '../data/shoot';
import { keepSaid, useWiki } from '../data/useWiki';
import type { DocId } from '../data/wiki';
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
  // 협찬에서 연 대화가 아니면 dealId가 null이다. 예시 협찬이면 letter가 null이다
  onSendReply: (dealId: string | null, text: string, letter: Letter | null) => void;
  // 비서의 기억의 문서를 연다
  onOpenDoc: (doc: DocId) => void;
  onShoot: (script: Script) => void;
  // original은 붙여 넣은 글, against는 내 기준과 다른 점
  onAddDeal: (deal: Found, original: string, against: string[]) => void;
  // 직접 넣은 협찬. 예시 협찬이면 없다
  savedOf: (dealId: string) => SavedDeal | undefined;
  // 브랜드가 다시 보낸 글을 그 협찬에 반영한다
  onMergeDeal: (dealId: string, again: Again) => void;
  onBack: () => void;
};

// 붙여 넣은 제안이 길면 말풍선에는 앞부분만 보여 준다
const SHOWN_CHARS = 240;
const SHOWN_USED = 3;
// 서버가 한 번에 받는 크기를 넘지 않는 글자 수
const MAX_CHARS = 10000;
const shorten = (text: string) => (text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS)}…` : text);

export default function AssistantScreen(props: Props) {
  const { subject, said, typing = false, desk, covers, onWrite, onSendReply, onOpenDoc, onShoot, onAddDeal, savedOf, onMergeDeal, onBack } = props;
  const toast = useToast();
  const { wiki } = useWiki();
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
  const dealId = dealIdOf(subject);
  const about = desk.deals.find(({ id }) => id === dealId);
  const own = !dealId || about?.own;
  // 하기로 한 뒤에 보내는 글은 답장이 아니다
  const letterName = about && about.stage !== '제안' && about.dropped === undefined ? '글' : '답장';

  const learn = ({ said: heard = [] }: Reply) => {
    if (isExampleTalk(subject, desk.deals)) return [];
    const mine = desk.deals.filter((deal) => deal.own).map(({ brand }) => brand);
    // 예시 협찬을 두고 한 말은 남기지 않는다
    return heard.filter(({ text }) => namedIn(text, desk.deals).every((deal) => deal.own)).map((one) => keepSaid(one, mine));
  };
  // before는 이번 말을 하기 전의 대화
  const ask = async (text: string, before: Line[], auto = false) => {
    setLines([...before, { me: text, auto }]);
    setFailed(null);
    setThinking(true);
    const asked = await askAssistant(desk, subject, before, text);
    // 답을 기다리다 나가도 들은 말은 남긴다
    const noted = 'answer' in asked ? learn(asked.answer) : [];
    if (!open.current) return;
    setThinking(false);
    if ('answer' in asked) {
      const { draft: letter, topics, script, rows, deal } = asked.answer;
      // 카드와 그 안의 버튼이 키보드에 가리지 않게 한다
      if (letter ?? topics ?? script ?? rows ?? deal) Keyboard.dismiss();
      setLines([...before, { me: text, auto }, { reply: { ...asked.answer, noted } }]);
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
  const change = (part: Partial<Reply>) =>
    setLines((old) => old.map((line, i) => (i === lastAt && 'reply' in line ? { reply: { ...line.reply, ...part } } : line)));

  const over = draft.trim().length - MAX_CHARS;
  const send = () => {
    const text = draft.trim().slice(0, MAX_CHARS);
    if (text === '' || thinking) return;
    setDraft('');
    say(text);
  };

  const dealCard = (found: Found, original: string, against: string[] = [], before?: string) => {
    const deal = toDeal(found);
    return (
      <View style={[kit.card, styles.card]}>
        <Body style={kit.title}>{deal.brand}</Body>
        <Body style={kit.sub}>{`${feeOf(deal)}, ${deal.work}`}</Body>
        <Body style={kit.strong}>{deal.due}</Body>
        {conditionsOf(deal).map((text) => (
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
        {before && <CheckLine icon={CircleAlert}>{before}</CheckLine>}
        {deal.asks.length > 0 && <Text style={[kit.strong, styles.asks]}>안 적혀 있어요</Text>}
        {deal.asks.map((text) => (
          <CheckLine key={text} icon={CircleHelp}>
            {text}
          </CheckLine>
        ))}
        <View style={styles.add}>
          <Button label="협찬에 넣기" onPress={() => onAddDeal(found, original, against)} />
        </View>
      </View>
    );
  };

  // 이미 넣은 협찬에서 무엇이 바뀌는지 보여 주고, 눌러야 반영한다
  const mergeCard = (before: SavedDeal, again: Again) => {
    const after = mergeDeal(before, again);
    const { rows, added, gone, heard } = changesOf(before, after);
    const asks = after.stage === '제안' ? after.asks : [];
    const groups = [
      ['새로 확인했어요', added, Check],
      ['이제 지워요', gone, X],
      ['답을 들었어요', heard, Check],
      ['내 기준과 달라요', again.against ?? [], CircleAlert],
      ['아직 안 적혀 있어요', asks, CircleHelp],
    ] as const;
    const same = rows.length + added.length + gone.length + heard.length === 0;
    return (
      <View style={[kit.card, styles.card]}>
        <Body style={kit.title}>{before.brand}</Body>
        {!isSameBrand(again.found.brand, before.brand) && (
          <CheckLine icon={CircleAlert} strong>{`받은 글의 브랜드: ${again.found.brand}. 이 협찬의 글이 맞는지 확인해 주세요.`}</CheckLine>
        )}
        {same && <Body style={kit.sub}>바뀌는 조건이 없어요.</Body>}
        {rows.map(({ name, from, to }) => (
          <View key={name} style={styles.changed}>
            <Text style={kit.sub}>{name}</Text>
            <Body style={kit.strong}>{`${from} → ${to}`}</Body>
          </View>
        ))}
        {groups.map(
          ([title, list, icon]) =>
            list.length > 0 && (
              <View key={title}>
                <Text style={[kit.strong, styles.asks]}>{title}</Text>
                {list.map((text) => (
                  <CheckLine key={text} icon={icon}>
                    {text}
                  </CheckLine>
                ))}
              </View>
            ),
        )}
        {!same && (
          <View style={styles.add}>
            <Button label="이 협찬에 반영하기" onPress={() => onMergeDeal(before.id, again)} />
          </View>
        )}
      </View>
    );
  };

  const foundCard = (found: Found, text: string, { gone, against, before: past }: Reply) => {
    const before = dealId ? savedOf(dealId) : undefined;
    // 다른 협찬의 대화에 새 제안을 붙여 넣었으면 새로 넣는다
    const mine = before && (subject.kind === 'paste' || isSameBrand(found.brand, before.brand));
    return mine ? mergeCard(before, { found, text, gone, against }) : dealCard(found, text, against, past);
  };

  const card = (reply: Reply, at: number) => {
    const active = at === lastAt;
    const { draft: letter, wrote, used = [], script, topics, rows, deal, noted = [] } = reply;
    const usedText = used.length > 0 && <Body style={kit.sub}>{['참고했어요', ...used.slice(0, SHOWN_USED)].join('\n')}</Body>;
    return (
      <>
        {deal && foundCard(deal, originalOf(lines, at), reply)}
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
            <Text style={kit.sub}>{`${wrote === undefined ? 'AI가 쓴' : '내가 고친'} ${letterName}`}</Text>
            <Body>{letter}</Body>
            {usedText}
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
                  <Button label={own ? `${letterName} 공유하기` : '답장 보내기'} onPress={() => onSendReply(dealId ?? null, letter, letterOf(lines, subject, desk.deals))} />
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
            {like && covers[like] && <Pic cover={covers[like]} style={styles.pic} />}
            <View style={styles.fill}>
              <Body style={kit.title}>{title}</Body>
              <Body style={kit.sub}>{note}</Body>
            </View>
            {active && <ChevronRight size={22} color={colors.text} />}
          </Press>
        ))}
        {letter === undefined && usedText}
        {wiki.changes
          .filter(({ source }) => source !== null && noted.includes(source))
          .map(({ id, doc, before: old, after }) => (
            <Press
              card
              key={id}
              style={styles.topic}
              onPress={() => {
                Keyboard.dismiss();
                onOpenDoc(doc);
              }}
              accessibilityRole="button"
            >
              <View style={styles.fill}>
                <Text style={kit.sub}>{after ? '비서의 기억에 적었어요' : '비서의 기억에서 지웠어요'}</Text>
                <Body style={kit.strong}>{(after ?? old)!.text}</Body>
              </View>
              <ChevronRight size={22} color={colors.text} />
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
      {over > 0 && (
        <Body style={[kit.sub, styles.over]}>{`글이 길어서 뒤의 ${over.toLocaleString('ko-KR')}자는 빼고 보내요. 마감이나 조건이 뒤에 있으면 나눠 보내 주세요.`}</Body>
      )}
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
  changed: { marginTop: space.xs },
  add: { marginTop: space.md },
  retry: { alignSelf: 'flex-start' },
  scene: { flexDirection: 'row', paddingVertical: space.xs },
  seconds: { width: 44, color: colors.sub },
  topic: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pic: { width: 56, height: 72 },
  dim: { opacity: disabledOpacity },
  over: { marginHorizontal: space.lg, marginVertical: space.xs },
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
