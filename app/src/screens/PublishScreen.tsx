import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Check, CircleAlert } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, CheckLine, Flow, kit, Pic, Screen, Section } from '../components/kit';
import type { Deal } from '../data/example';
import { countWord, publishChecks } from '../data/suggestions';
import type { Project } from '../editor/project';
import { hand, space } from '../theme';
import type { Writing } from './AssistantScreen';

type Props = {
  project: Project;
  cover: string | undefined;
  deal: Deal | null;
  onWrite: (writing: Writing) => void;
  onBack: () => void;
};

export default function PublishScreen({ project, cover, deal, onWrite, onBack }: Props) {
  const draft = deal?.caption ?? '';
  const [caption, setCaption] = useState(draft);
  const checks = deal?.reelGuide ? publishChecks(deal.reelGuide, project, caption) : [];
  const left = checks.filter(({ done }) => !done).length;
  const write = () => onWrite({ title: '캡션', placeholder: '릴스에 붙일 글을 적어요', text: caption, onDone: setCaption });

  return (
    <Screen
      onBack={onBack}
      headline={left === 0 ? '이제 올려도 돼요' : `*${countWord(left)} 가지*만\n더 고쳐 주세요`}
      footer={
        caption === '' ? (
          <Button label="캡션 적기" onPress={write} />
        ) : (
          <Button label="캡션 공유하기" onPress={() => Share.share({ message: caption })} />
        )
      }
    >
      <View style={styles.post}>
        <Pic cover={cover} style={styles.cover} />
        <View style={styles.fill}>
          <Text style={kit.sub}>{caption !== '' && caption === draft ? 'AI가 쓴 캡션, 예시' : '캡션'}</Text>
          <Body>{caption === '' ? '아직 적은 캡션이 없어요.' : caption}</Body>
          {caption !== '' && (
            <View style={styles.edit}>
              <Button label="고치기" kind="secondary" small onPress={write} />
            </View>
          )}
        </View>
      </View>
      <Flow steps={['기획', '촬영', '편집', '올리기']} now={3} />
      {checks.length > 0 && (
        <>
          <Section>{`${deal!.short} 조건을 확인했어요`}</Section>
          {checks.map(({ text, done }) => (
            <CheckLine key={text} icon={done ? Check : CircleAlert} strong={!done}>
              {text}
            </CheckLine>
          ))}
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
  edit: { alignSelf: 'flex-start', marginTop: space.sm },
  note: { marginTop: space.sm },
});
