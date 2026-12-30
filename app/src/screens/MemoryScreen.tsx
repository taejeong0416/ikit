import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Row, RowIcon, Screen, Section, TrashButton } from '../components/kit';
import { useToast } from '../components/Toast';
import { isEdited, KINDS, sentOf } from '../data/sources';
import { changeWiki, forgetSources, undoChange, useWiki } from '../data/useWiki';
import { canUndo, docsOf, habitOf, linesIn, maxOf, nameOf, notesOf, whyOf, writeNote, type DocId, type Note } from '../data/wiki';
import { formatDay } from '../editor/timeline';
import { space } from '../theme';
import type { Writing } from './AssistantScreen';

// lead는 적은 글 앞에 붙여 무엇인지 알게 하는 말이다
type Asked = { title: string; placeholder: string; sub?: string; lead?: string };
const RULE = '예: 릴스는 50만 원부터 받아요';
const REF = '어디가 좋은지와 링크를 적어요\n예: 첫 장면에 결과부터 보여 줘서 좋아요';
// 비어 있는 문서에서 먼저 묻는 것. 댓글에서 자주 묻는 것을 고른다
const ASKED: Partial<Record<DocId, Asked[]>> = {
  me: [
    { title: '말투', placeholder: '예: 친구에게 말하듯 짧게, 느낌표는 안 써요', lead: '말투: ' },
    { title: '키와 사이즈', placeholder: '예: 키는 162cm이고 상의는 55를 입어요' },
    { title: '촬영 장비', placeholder: '예: 휴대폰과 삼각대로 찍어요' },
    { title: '자주 쓰는 제품', placeholder: '예: 쿠션은 21호를 써요' },
  ],
  rules: [{ title: '기준 적기', placeholder: RULE, sub: '받은 제안이 기준과 다르면 알려 줘요' }],
  refs: [{ title: '따라 하고 싶은 릴스 적기', placeholder: REF, sub: '주제와 대본을 쓸 때 참고해요' }],
};
const EMPTY = {
  me: '말투와 자주 묻는 것을 적어 두면 글에 써요',
  rules: '받은 제안이 기준과 다르면 알려 줘요',
  refs: '따라 하고 싶은 릴스의 좋은 점을 적어요',
} as const;
const SHOWN_CHANGES = 3;
const SHOWN_CHARS = 120;
const shorten = (text: string) => (text.length > SHOWN_CHARS ? `${text.slice(0, SHOWN_CHARS)}…` : text);

export default function MemoryScreen({ onOpen, onBack }: { onOpen: (doc: DocId) => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { wiki, shelf } = useWiki();
  const [all, setAll] = useState(false);
  const habits = KINDS.filter((kind) => notesOf(wiki, habitOf(kind)).length > 0 || sentOf(shelf.list, kind).length > 0);
  const latest = (doc: DocId) => Math.max(...notesOf(wiki, doc).map(({ at }) => at));
  const brands = docsOf(wiki)
    .filter((doc) => doc.startsWith('brand:'))
    .sort((a, b) => latest(b) - latest(a));
  const changes = wiki.changes.slice(0, all ? undefined : SHOWN_CHANGES);
  return (
    <Screen onBack={onBack} headline={'비서가 이것을\n기억하고 써요'}>
      <Section>나와 협찬</Section>
      {(['me', 'rules', 'refs'] as const).map((doc) => {
        const notes = notesOf(wiki, doc);
        return <Row key={doc} title={nameOf(doc)} sub={notes.length > 0 ? shorten(notes.map(({ text }) => text).join(', ')) : EMPTY[doc]} onPress={() => onOpen(doc)} />;
      })}
      <Section>글 버릇</Section>
      {habits.map((kind) => {
        const [notes, sent] = [notesOf(wiki, habitOf(kind)), sentOf(shelf.list, kind)];
        return (
          <Row
            key={kind}
            title={nameOf(habitOf(kind))}
            sub={notes.length > 0 ? shorten(notes.map(({ text }) => text).join(', ')) : `보낸 글 ${sent.length}개를 보고 써요`}
            onPress={() => onOpen(habitOf(kind))}
          />
        );
      })}
      {habits.length === 0 && <Body style={kit.sub}>비서와 쓴 답장과 캡션을 보내면 여기에 모아요. 두 번 넘게 똑같이 고친 것은 버릇으로 적어 둬요.</Body>}
      {brands.length > 0 && <Section>브랜드</Section>}
      {brands.map((doc) => (
        <Row key={doc} title={nameOf(doc)} sub={shorten(notesOf(wiki, doc).at(-1)!.text)} onPress={() => onOpen(doc)} />
      ))}
      {changes.length > 0 && <Section>최근에 고친 것</Section>}
      {changes.map((change) => {
        const { id, doc, at, before, after } = change;
        const what = !before ? '적음' : after ? `"${shorten(before.text)}"에서 바꿈` : '지움';
        return (
          <Row
            key={id}
            title={(after ?? before)!.text}
            sub={`${nameOf(doc)}, ${formatDay(new Date(at))}, ${what}`}
            onPress={() => onOpen(doc)}
            end={
              canUndo(wiki, change) ? (
                <Button
                  label="되돌리기"
                  kind="text"
                  small
                  accessibilityLabel={`${(after ?? before)!.text} 되돌리기`}
                  onPress={() => {
                    undoChange(id);
                    toast('되돌렸어요.');
                  }}
                />
              ) : undefined
            }
          />
        );
      })}
      {!all && wiki.changes.length > SHOWN_CHANGES && <Row title={`모두 보기, ${wiki.changes.length}개`} onPress={() => setAll(true)} />}
      <Body style={[kit.sub, styles.note]}>
        휴대폰에만 저장하고, AI에게 부탁할 때 그 일에 필요한 것만 보내요. 브랜드에 보내는 답장은 말투와 상관없이 존댓말로 쓰고, 협찬 기준은 답장에 먼저 밝히지 않아요.
      </Body>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

type DocProps = { doc: DocId; onWrite: (writing: Writing) => void; onBack: () => void };

export function DocScreen({ doc, onWrite, onBack }: DocProps) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { wiki, shelf } = useWiki();
  const kind = KINDS.find((one) => habitOf(one) === doc);
  const notes = notesOf(wiki, doc);
  const sent = kind ? sentOf(shelf.list, kind) : [];
  const hasTone = notes.some(({ text }) => text.includes('말투'));
  const asked = (ASKED[doc] ?? []).filter(({ lead }) => notes.length === 0 || (lead !== undefined && !hasTone));
  // 레퍼런스는 어디가 좋은지와 링크를 나눠 둔다
  const read = (text: string) => {
    const link = doc === 'refs' ? text.match(/https?:\/\/\S+/)?.[0] : undefined;
    return { link, lines: linesIn(link ? text.replace(link, ' ') : text) };
  };
  const put = (note: Note | null, text: string) => {
    const { link, lines } = read(text);
    if (lines.length === 0) {
      toast('비서는 링크의 영상을 볼 수 없어요.\n어디가 좋은지도 적어 주세요.');
      return;
    }
    let failed = false;
    changeWiki((old) =>
      lines.reduce((now, line, i) => {
        const next = writeNote(now, doc, i === 0 && note ? note.id : null, line, Date.now(), link);
        failed ||= next === null;
        return next ?? now;
      }, old),
    );
    if (failed) toast(notes.length >= maxOf(doc) ? '더 적을 자리가 없어요. 다른 것을 지우고 적어 주세요.' : '이미 적혀 있어요.');
  };
  const write = (note: Note | null, { title, placeholder, lead = '' }: Asked) =>
    onWrite({ title, placeholder, text: note ? [note.text, note.link].filter(Boolean).join('\n') : '', onDone: (text) => put(note, text.includes('말투') ? text : `${lead}${text}`) });
  const usual = { title: nameOf(doc), placeholder: doc === 'rules' ? RULE : doc === 'refs' ? REF : doc === 'me' ? '예: 강아지 두 마리와 살아요' : '비서가 알아 둘 것을 적어요' };
  const plus = <RowIcon icon={Plus} />;
  return (
    <Screen onBack={onBack} headline={nameOf(doc)}>
      <View style={styles.list}>
        {notes.map((note) => (
          <Row
            key={note.id}
            title={note.text}
            sub={[note.link?.replace(/^https?:\/\/(www\.)?/, '').split('?')[0], whyOf(note, shelf.list)].filter(Boolean).join('\n')}
            onPress={() => write(note, usual)}
            end={<TrashButton name={note.text} onPress={() => changeWiki((old) => writeNote(old, doc, note.id, null, Date.now()) ?? old)} />}
          />
        ))}
        {notes.length === 0 && kind && <Body style={[kit.sub, styles.lead]}>두 번 넘게 똑같이 고친 것을 버릇으로 적어 둬요. 아직 찾은 버릇은 없어요.</Body>}
        {asked.map((one) => (
          <Row key={one.title} left={plus} title={one.title} sub={one.sub ?? one.placeholder} onPress={() => write(null, one)} />
        ))}
        {(notes.length > 0 || asked.length === 0) && <Row left={plus} title={notes.length > 0 ? '더 적기' : '직접 적기'} onPress={() => write(null, usual)} />}
      </View>
      {sent.length > 0 && <Section>보낸 글</Section>}
      {sent.length > 0 && <Body style={kit.sub}>새 글을 쓸 때 두 개를 골라 참고해요. 따라 하지 않았으면 하는 글은 지워 주세요.</Body>}
      {sent.map((one) => (
        <Row
          key={one.id}
          title={[one.brand, formatDay(new Date(one.at)), ...(isEdited(one) ? ['고쳐서 보냄'] : [])].filter(Boolean).join(', ')}
          sub={shorten(one.text)}
          end={<TrashButton name={`${one.brand} ${formatDay(new Date(one.at))} 글`} onPress={() => forgetSources([one.id])} />}
        />
      ))}
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.md },
  lead: { marginBottom: space.sm },
  note: { marginTop: space.lg },
});
