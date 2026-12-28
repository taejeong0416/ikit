import { useState } from 'react';
import { Linking, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Button from '../components/Button';
import { useDialog } from '../components/Dialog';
import { Body, kit, Row, Screen, Section } from '../components/kit';
import { useToast } from '../components/Toast';
import { loadMemory, saveMemory, type Memory } from '../data/memory';
import { eraseAll, eraseModel, sizeText, usedBytes } from '../data/storage';
import { colors, size, space } from '../theme';
import type { Writing } from './AssistantScreen';

const { version } = (require('../../app.json') as { expo: { version: string } }).expo;

type MyProps = {
  example: boolean;
  onExample: (on: boolean) => void;
  onConnect: () => void;
  onOpen: (page: 'memory' | 'storage' | 'terms' | 'privacy') => void;
  onBack: () => void;
};

export default function MyScreen({ example, onExample, onConnect, onOpen, onBack }: MyProps) {
  const insets = useSafeAreaInsets();
  const [used] = useState(usedBytes);
  return (
    <Screen onBack={onBack} headline="마이페이지">
      <Section>내 계정</Section>
      <Row title="인스타그램" sub="아직 연결하지 않았어요" onPress={onConnect} />
      <Section>비서</Section>
      <Row title="비서의 기억" sub="답장과 캡션에 쓸 말투와 나에 대한 사실" onPress={() => onOpen('memory')} />
      <Section>앱</Section>
      <View style={styles.toggle}>
        <View style={styles.fill}>
          <Body>예시로 둘러보기</Body>
          <Body style={kit.sub}>예시 협찬, 댓글, 성과를 채워서 보여 줘요</Body>
        </View>
        <Switch
          value={example}
          onValueChange={onExample}
          trackColor={{ false: colors.line, true: colors.text }}
          thumbColor={colors.bg}
          accessibilityLabel="예시로 둘러보기"
        />
      </View>
      <Row title="저장 공간" right={sizeText(used.works + used.model)} onPress={() => onOpen('storage')} />
      <Row title="사진과 마이크 권한" sub="휴대폰 설정에서 바꿔요" onPress={() => Linking.openSettings()} />
      <Section>정보</Section>
      <Row title="이용약관" onPress={() => onOpen('terms')} />
      <Row title="개인정보 처리방침" onPress={() => onOpen('privacy')} />
      <Row title="앱 버전" right={version} />
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const NOTES: { key: keyof Memory; title: string; empty: string; placeholder: string }[] = [
  { key: 'tone', title: '말투', empty: '적지 않으면 영상의 자막을 보고 맞춰요.', placeholder: '예: 친구에게 말하듯 짧게, 느낌표는 안 써요' },
  { key: 'facts', title: '나에 대해', empty: '댓글에서 자주 묻는 것을 적어 두면 답장에 써요.', placeholder: '예: 키는 162cm이고 상의는 55를 입어요' },
];

export function MemoryScreen({ onWrite, onBack }: { onWrite: (writing: Writing) => void; onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [memory, setMemory] = useState(loadMemory);
  const change = (key: keyof Memory, text: string | null) => {
    saveMemory({ ...memory, [key]: text });
    setMemory(loadMemory());
  };
  return (
    <Screen onBack={onBack} headline={'비서가 이것을\n기억하고 써요'}>
      {NOTES.map(({ key, title, empty, placeholder }) => {
        const text = memory[key];
        const write = () => onWrite({ title, placeholder, text: text ?? '', onDone: (next) => change(key, next) });
        return (
          <View key={key}>
            <Section>{title}</Section>
            <Body style={text ? undefined : kit.sub}>{text ?? empty}</Body>
            <View style={styles.buttons}>
              <Button label={text ? '고치기' : '적기'} kind="secondary" small accessibilityLabel={`${title} ${text ? '고치기' : '적기'}`} onPress={write} />
              {text && <Button label="지우기" kind="text" small accessibilityLabel={`${title} 지우기`} onPress={() => change(key, null)} />}
            </View>
          </View>
        );
      })}
      <Body style={[kit.sub, styles.note]}>휴대폰에만 저장하고, AI에게 글을 부탁할 때 함께 보내요.</Body>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

type StorageProps = {
  // 만들고 있는 릴스와 촬영의 수
  works: number;
  onErased: () => void;
  onBack: () => void;
};

export function StorageScreen({ works, onErased, onBack }: StorageProps) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const toast = useToast();
  const [used, setUsed] = useState(usedBytes);
  const dropModel = () =>
    dialog({
      title: '자동 자막 모델을 지울까요?',
      body: '자동 자막을 다시 쓸 때 내려받아야 해요.',
      action: {
        label: '지우기',
        onPress: () => {
          eraseModel();
          setUsed(usedBytes());
        },
      },
    });
  const dropAll = () =>
    dialog({
      title: '모두 지울까요?',
      body: '릴스와 촬영본, 직접 넣은 협찬과 일정, 비서의 기억이 사라지고 되살릴 수 없어요. 갤러리에 저장한 영상은 남아요.',
      action: {
        label: '모두 지우기',
        onPress: () => {
          eraseAll();
          toast('모두 지웠어요.');
          onErased();
        },
      },
    });
  return (
    <Screen onBack={onBack} headline={`${sizeText(used.works + used.model)}를\n쓰고 있어요`}>
      <View style={styles.list}>
        <Row title="릴스와 촬영본" sub={works > 0 ? `${works}개, 만들기 탭에서 하나씩 지워요` : '아직 없어요'} right={sizeText(used.works)} />
        <View style={styles.toggle}>
          <View style={styles.fill}>
            <Body>자동 자막 모델</Body>
            <Body style={kit.sub}>{used.model > 0 ? '자동 자막을 안 쓰면 지워도 돼요' : '자동 자막을 처음 쓸 때 내려받아요'}</Body>
          </View>
          <Text style={kit.strong}>{sizeText(used.model)}</Text>
          {used.model > 0 && <Button label="지우기" kind="secondary" small accessibilityLabel="자동 자막 모델 지우기" onPress={dropModel} />}
        </View>
      </View>
      <View style={styles.all}>
        <Button label="앱에 저장한 내용 모두 지우기" kind="secondary" onPress={dropAll} />
      </View>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.hit + space.page, paddingVertical: space.sm },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  note: { marginTop: space.xl },
  list: { marginTop: space.md },
  all: { marginTop: space.xl },
});
