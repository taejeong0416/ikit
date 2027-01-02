import { useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { Check, CircleAlert } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, CheckLine, kit, Pic, Screen, Section } from '../components/kit';
import { useDialog } from '../components/Dialog';
import { useToast } from '../components/Toast';
import type { Deal } from '../data/example';
import { isExampleReel } from '../data/exampleReels';
import { skip, unskip } from '../data/guide';
import { countWord, isLeft, keptText, publishChecks, skippedIn } from '../data/suggestions';
import { writeCaption } from '../data/writer';
import { keepSent } from '../data/useWiki';
import type { Post, Project } from '../editor/project';
import { hand, space } from '../theme';
import type { Writing } from './AssistantScreen';

type Props = {
  project: Project;
  cover: string | undefined;
  deal: Deal | null;
  onSave: (project: Project) => void;
  onWrite: (writing: Writing) => void;
  // 올렸다고 답하면 부른다. 아직 올리지 않은 내 협찬에만 있다
  onPosted?: () => void;
  onBack: () => void;
};

export default function PublishScreen({ project, cover, deal, onSave, onWrite, onPosted, onBack }: Props) {
  const toast = useToast();
  const dialog = useDialog();
  // 저장하지 못해도 화면에는 남긴다
  const [post, setPost] = useState(project.post);
  const { text: caption, used } = post;
  const byAi = caption !== '' && caption === post.ai;
  // 답을 기다리는 사이에 바뀐 릴스에 적는다
  const latest = useRef(project);
  latest.current = { ...project, post };
  const savePost = (next: Post) => {
    setPost(next);
    onSave({ ...latest.current, post: next });
  };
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
    savePost({ text: asked.answer.text, ai: asked.answer.text, used: asked.answer.used });
  };
  useEffect(() => {
    open.current = true;
    if (caption === '') ask();
    return () => {
      open.current = false;
    };
  }, []);
  const checks = deal?.reelGuide ? publishChecks(deal.reelGuide, project, caption) : [];
  const left = checks.filter(isLeft);
  const skipped = skippedIn(checks);
  const headline = () => {
    if (asking) return '캡션을 쓰고\n있어요';
    if (left.length > 0) return `*${countWord(left.length)} 가지*만\n더 고쳐 주세요`;
    if (caption === '') return '캡션을\n적어 주세요';
    return skipped > 0 ? keptText(skipped, '\n') : '이제 올려도 돼요';
  };
  const share = async () => {
    const { action } = await Share.share({ message: caption });
    // 예시 릴스의 글은 쌓지 않는다
    if (action === Share.dismissedAction) return;
    if (deal ? deal.own : !isExampleReel(project.id)) {
      keepSent({
        type: 'sent',
        kind: deal ? '협찬 캡션' : '일반 캡션',
        dealId: deal?.id ?? null,
        brand: deal?.brand ?? '',
        short: deal?.short ?? '',
        reelId: project.id,
        ai: post.ai,
        text: caption,
        asked: [],
      });
    }
    // 안드로이드는 공유를 취소해도 알려 주지 않는다
    if (!onPosted || !open.current) return;
    dialog({
      title: '릴스를 올렸나요?',
      body: '올렸으면 협찬에도 올린 것으로 적어 둘게요.',
      close: '아직이요',
      action: { label: '올렸어요', onPress: onPosted },
    });
  };
  const write = () => onWrite({ title: '캡션', placeholder: '릴스에 붙일 글을 적어요', text: caption, onDone: (text) => savePost({ ...latest.current.post, text }) });

  return (
    <Screen
      onBack={onBack}
      headline={headline()}
      footer={
        caption === '' ? (
          <Button label="직접 적기" disabled={asking} onPress={write} />
        ) : (
          <Button label="캡션 공유하기" disabled={asking} onPress={share} />
        )
      }
    >
      <Section
        action={
          !asking && (
            <View style={styles.edit}>
              <Button label={caption === '' ? 'AI가 쓰기' : '다시 쓰기'} kind="text" small onPress={ask} />
              {caption !== '' && <Button label="고치기" kind="text" small onPress={write} />}
            </View>
          )
        }
      >
        {byAi ? 'AI가 쓴 캡션' : '캡션'}
      </Section>
      {byAi && used.length > 0 && <Body style={kit.sub}>{['참고했어요', ...used.slice(0, 3)].join('\n')}</Body>}
      <View style={styles.post}>
        <Pic cover={cover} style={styles.cover} />
        <Body style={styles.fill}>{caption !== '' ? caption : asking ? '영상의 자막을 읽고 있어요.' : '아직 적은 캡션이 없어요.'}</Body>
      </View>
      {checks.length > 0 && (
        <>
          <Section>{`${deal!.short} 조건을 확인했어요`}</Section>
          {checks.map((check) => (
            <CheckLine key={check.text} icon={check.done ? Check : CircleAlert} strong={isLeft(check)} dim={check.skipped} end={check.skipped ? '넘김' : undefined}>
              {check.text}
            </CheckLine>
          ))}
          {!asking && left.length > 0 && (
            <View style={styles.skip}>
              <Button
                label="무시하고 넘어가기"
                kind="secondary"
                small
                onPress={() => onSave(skip(latest.current, left.flatMap(({ keys }) => keys)))}
              />
            </View>
          )}
          {!asking && left.length === 0 && skipped > 0 && (
            <View style={styles.skip}>
              <Button label="다시 확인하기" kind="secondary" small onPress={() => onSave(unskip(latest.current))} />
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
  post: { flexDirection: 'row', gap: space.lg, marginTop: space.xs, marginBottom: space.sm },
  cover: { width: 84, height: 140, ...hand.button },
  // 글자의 오른쪽 끝을 본문과 맞춘다
  edit: { flexDirection: 'row', marginRight: -space.md },
  skip: { flexDirection: 'row', marginTop: space.sm },
  note: { marginTop: space.sm },
});
