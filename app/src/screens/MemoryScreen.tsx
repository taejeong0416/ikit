import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';

import { Body, kit, Row, RowIcon, Screen, Section, TrashButton } from '../components/kit';
import { useToast } from '../components/Toast';
import { addRef, linesOf, loadMemory, putLine, readRef, refText, saveMemory, type LineKey, type Memory } from '../data/memory';
import { loadWritings, saveWritings, type Writing as Edited } from '../data/writings';
import { formatDay } from '../editor/timeline';
import { space } from '../theme';
import type { Writing } from './AssistantScreen';

// 댓글에서 자주 묻는 것
const ASKED = [
  { title: '키와 사이즈', placeholder: '예: 키는 162cm이고 상의는 55를 입어요' },
  { title: '촬영 장비', placeholder: '예: 휴대폰과 삼각대로 찍어요' },
  { title: '자주 쓰는 제품', placeholder: '예: 쿠션은 21호를 써요' },
];
const RULE = '예: 릴스는 50만 원부터 받아요';
const REF = '어디가 좋은지 적고, 링크가 있으면 함께 붙여요\n예: 첫 장면에 완성된 모습부터 보여 줘서 좋아요';

type Props = { onWrite: (writing: Writing) => void; onOpenWritings: () => void; onBack: () => void };

export default function MemoryScreen({ onWrite, onOpenWritings, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const [memory, setMemory] = useState(loadMemory);
  const [edited] = useState(() => loadWritings().length);
  const [facts, rules] = [linesOf(memory, 'facts'), linesOf(memory, 'rules')];
  const change = (next: Memory | null) => {
    if (!next) {
      toast('더 적을 자리가 없어요. 다른 것을 줄이거나 지워 주세요.');
      return;
    }
    saveMemory(next);
    setMemory(loadMemory());
  };
  const writeTone = () =>
    onWrite({ title: '말투', placeholder: '예: 친구에게 말하듯 짧게, 느낌표는 안 써요', text: memory.tone ?? '', onDone: (tone) => change({ ...memory, tone }) });
  const writeLine = (key: LineKey, at: number, title: string, placeholder: string) =>
    onWrite({ title, placeholder, text: linesOf(memory, key)[at] ?? '', onDone: (text) => change(putLine(memory, key, at, text)) });
  const writeFact = (at: number, title = '나에 대해', placeholder = '예: 강아지 두 마리와 살아요') => writeLine('facts', at, title, placeholder);
  // at이 없으면 새로 적는다
  const writeRef = (at?: number) =>
    onWrite({
      title: '레퍼런스',
      placeholder: REF,
      text: at === undefined ? '' : refText(memory.refs[at]),
      onDone: (text) => {
        const ref = readRef(text);
        if (!ref) toast('비서는 링크의 영상을 볼 수 없어요. 어디가 좋은지도 적어 주세요.');
        else change(at === undefined ? addRef(memory, ref) : { ...memory, refs: memory.refs.with(at, ref) });
      },
    });
  const plus = <RowIcon icon={Plus} />;
  const lines = (key: LineKey, title: string, placeholder: string) =>
    linesOf(memory, key).map((line, i) => (
      <Row
        key={`${i}${line}`}
        title={line}
        onPress={() => writeLine(key, i, title, placeholder)}
        end={<TrashButton name={line} onPress={() => change(putLine(memory, key, i, null))} />}
      />
    ));
  return (
    <Screen onBack={onBack} headline={'비서가 이것을\n기억하고 써요'}>
      <Section>말투</Section>
      {memory.tone ? (
        <Row title={memory.tone} onPress={writeTone} end={<TrashButton name="말투" onPress={() => change({ ...memory, tone: null })} />} />
      ) : (
        <Row left={plus} title="말투 적기" sub="적지 않으면 영상의 자막을 보고 맞춰요" onPress={writeTone} />
      )}
      <Row
        title="고쳐 보낸 글"
        sub={edited > 0 ? `${edited}개를 보고 고친 방식을 따라 써요` : 'AI가 쓴 답장과 캡션을 고쳐서 보내면 여기에 모여요'}
        onPress={edited > 0 ? onOpenWritings : undefined}
      />
      <Section>나에 대해</Section>
      {lines('facts', '나에 대해', '예: 강아지 두 마리와 살아요')}
      {facts.length === 0 ? (
        ASKED.map(({ title, placeholder }) => (
          <Row key={title} left={plus} title={title} sub={placeholder} onPress={() => writeFact(0, title, placeholder)} />
        ))
      ) : (
        <Row left={plus} title="더 적기" onPress={() => writeFact(facts.length)} />
      )}
      <Section>협찬 기준</Section>
      {lines('rules', '협찬 기준', RULE)}
      <Row
        left={plus}
        title={rules.length > 0 ? '더 적기' : '기준 적기'}
        sub={rules.length > 0 ? undefined : '받은 제안이 기준과 다르면 알려 줘요'}
        onPress={() => writeLine('rules', rules.length, '협찬 기준', RULE)}
      />
      <Section>레퍼런스</Section>
      {memory.refs.map((ref, i) => (
        <Row
          key={`${i}${ref.note}`}
          title={ref.note}
          sub={ref.link?.replace(/^https?:\/\/(www\.)?/, '').split('?')[0]}
          onPress={() => writeRef(i)}
          end={<TrashButton name={ref.note} onPress={() => change({ ...memory, refs: memory.refs.toSpliced(i, 1) })} />}
        />
      ))}
      <Row
        left={plus}
        title={memory.refs.length > 0 ? '더 적기' : '따라 하고 싶은 릴스 적기'}
        sub={memory.refs.length > 0 ? undefined : '주제와 대본을 쓸 때 참고해요'}
        onPress={() => writeRef()}
      />
      <Body style={[kit.sub, styles.note]}>
        휴대폰에만 저장하고, AI에게 글을 부탁할 때 함께 보내요. 브랜드에 보내는 답장은 말투와 상관없이 존댓말로 쓰고, 협찬 기준은 답장에 먼저 밝히지 않아요.
      </Body>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const SHOWN_CHARS = 120;
const KINDS = [
  ['답장', 'reply'],
  ['캡션', 'caption'],
] as const;

export function WritingsScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [list, setList] = useState(loadWritings);
  const drop = (one: Edited) => {
    const next = list.filter((other) => other !== one);
    saveWritings(next);
    setList(next);
  };
  return (
    <Screen onBack={onBack} headline={list.length > 0 ? '고친 방식을\n따라 써요' : '모아 둔 글이\n없어요'}>
      <Body style={[kit.sub, styles.lead]}>종류마다 최근에 고친 글 세 개를 참고해요. 따라 하지 않았으면 하는 글은 지워 주세요.</Body>
      {KINDS.map(([title, kind]) => {
        const some = list.filter((one) => one.kind === kind);
        return (
          some.length > 0 && (
            <View key={kind}>
              <Section>{title}</Section>
              {some.map((one) => (
                <Row
                  key={one.of}
                  title={`${one.to}, ${formatDay(new Date(one.at))}`}
                  sub={one.mine.length > SHOWN_CHARS ? `${one.mine.slice(0, SHOWN_CHARS)}…` : one.mine}
                  end={<TrashButton name={`${one.to} ${title}`} onPress={() => drop(one)} />}
                />
              ))}
            </View>
          )
        );
      })}
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: space.lg },
  lead: { marginTop: space.sm },
});
