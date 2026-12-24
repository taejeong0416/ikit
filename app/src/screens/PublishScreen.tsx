import { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Check, CircleAlert } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, CheckLine, Flow, kit, Pic, Screen, Section } from '../components/kit';
import { useToast } from '../components/Toast';
import type { Deal } from '../data/example';
import { skip, unskip } from '../data/guide';
import { countWord, isLeft, publishChecks } from '../data/suggestions';
import { writeCaption } from '../data/writer';
import type { Project } from '../editor/project';
import { hand, space } from '../theme';
import type { Writing } from './AssistantScreen';

type Props = {
  project: Project;
  cover: string | undefined;
  deal: Deal | null;
  onSave: (project: Project) => void;
  onWrite: (writing: Writing) => void;
  onBack: () => void;
};

export default function PublishScreen({ project, cover, deal, onSave, onWrite, onBack }: Props) {
  const toast = useToast();
  const [caption, setCaption] = useState('');
  // 고치지 않은 AI의 캡션인지
  const [byAi, setByAi] = useState(false);
  const [asking, setAsking] = useState(false);
  const open = useRef(true);
  const ask = async () => {
    setAsking(true);
    const asked = await writeCaption(project, deal, caption);
    if (!open.current) return;
    setAsking(false);
    if ('error' in asked) {
      toast(asked.error);
      return;
    }
    setCaption(asked.answer);
    setByAi(true);
  };
  useEffect(() => {
    open.current = true;
    ask();
    return () => {
      open.current = false;
    };
  }, []);
  const checks = deal?.reelGuide ? publishChecks(deal.reelGuide, project, caption) : [];
  const left = checks.filter(isLeft);
  const change = (text: string) => {
    setCaption(text);
    setByAi(false);
  };
  const write = () => onWrite({ title: '캡션', placeholder: '릴스에 붙일 글을 적어요', text: caption, onDone: change });

  return (
    <Screen
      onBack={onBack}
      headline={asking ? '캡션을 쓰고\n있어요' : left.length === 0 ? '이제 올려도 돼요' : `*${countWord(left.length)} 가지*만\n더 고쳐 주세요`}
      footer={
        caption === '' ? (
          <Button label="직접 적기" disabled={asking} onPress={write} />
        ) : (
          <Button label="캡션 공유하기" disabled={asking} onPress={() => Share.share({ message: caption })} />
        )
      }
    >
      <View style={styles.post}>
        <Pic cover={cover} style={styles.cover} />
        <View style={styles.fill}>
          <Text style={kit.sub}>{byAi ? 'AI가 쓴 캡션' : '캡션'}</Text>
          <Body>{caption !== '' ? caption : asking ? '영상의 자막을 읽고 있어요.' : '아직 적은 캡션이 없어요.'}</Body>
          {!asking && (
            <View style={styles.edit}>
              {caption !== '' && <Button label="고치기" kind="secondary" small onPress={write} />}
              <Button label={caption === '' ? 'AI가 쓰기' : '다시 쓰기'} kind="secondary" small onPress={ask} />
            </View>
          )}
        </View>
      </View>
      <Flow steps={['기획', '촬영', '편집', '올리기']} now={3} />
      {checks.length > 0 && (
        <>
          <Section>{`${deal!.short} 조건을 확인했어요`}</Section>
          {checks.map((check) => (
            <CheckLine key={check.text} icon={check.done ? Check : CircleAlert} strong={isLeft(check)} dim={check.skipped}>
              {check.text}
            </CheckLine>
          ))}
          {!asking && left.length > 0 && (
            <View style={styles.skip}>
              <Button
                label="무시하고 넘어가기"
                kind="secondary"
                small
                onPress={() => onSave(skip(project, left.flatMap(({ keys }) => keys)))}
              />
            </View>
          )}
          {left.length === 0 && checks.some(({ skipped }) => skipped) && (
            <View style={styles.skip}>
              <Button label="다시 확인하기" kind="secondary" small onPress={() => onSave(unskip(project))} />
            </View>
          )}
          <Text style={[kit.sub, styles.note]}>참고용 확인이고, 법률 자문이 아니에요.</Text>
        </>
      )}
      <Body style={[kit.sub, styles.note]}>
        인스타그램에 바로 올리기는 아직 연결되지 않았어요. 저장한 영상을 인스타그램에서 고르고 캡션을 붙여 넣어 주세요.
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  post: { flexDirection: 'row', gap: space.lg, marginTop: space.md, marginBottom: space.page },
  cover: { width: 104, height: 168, ...hand.button },
  edit: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  skip: { flexDirection: 'row', marginTop: space.sm },
  note: { marginTop: space.sm },
});
