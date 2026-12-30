import { useEffect, useState } from 'react';
import { AppState, Image, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getRecordingPermissionsAsync } from 'expo-audio';
import { getPermissionsAsync } from 'expo-media-library';
import { Check, UserRound } from 'lucide-react-native';

import Button from '../components/Button';
import { useDialog } from '../components/Dialog';
import { Body, kit, Pic, Row, Screen, Section, TrashButton } from '../components/kit';
import { PartFailed } from '../components/NotReady';
import { useToast } from '../components/Toast';
import { failureNotice, missingPart, noticeOf, type Connection, type Profile as Me } from '../data/channel';
import { countText } from '../data/insights';
import { linesOf, loadMemory, saveMemory, type Memory, type Pay } from '../data/memory';
import { eraseAll, eraseModel, sizeText, usedBytes, workBytes } from '../data/storage';
import { rateText } from '../data/tax';
import { scheduleNotices, type Notices } from '../data/useNotices';
import { colors, fonts, fontSize, size, space } from '../theme';

const { version } = (require('../../app.json') as { expo: { version: string } }).expo;

type MyProps = {
  connection: Connection;
  onRetry: () => void;
  example: boolean;
  onExample: (on: boolean) => void;
  notices: Notices;
  onConnect: () => void;
  onOpen: (page: 'talk' | 'memory' | 'pay' | 'storage' | 'terms' | 'privacy' | 'licenses') => void;
  onLogOut: () => void;
  // 서버의 계정을 지운다. 지웠으면 true
  onQuit: () => Promise<boolean>;
  onBack: () => void;
};

const NoFace = () => (
  <View style={[styles.face, styles.noFace]}>
    <UserRound size={32} color={colors.sub} />
  </View>
);

const Profile = ({ me: { name, handle, followers, picture } }: { me: Me }) => (
  <View style={styles.profile}>
    {picture ? (
      <Image source={typeof picture === 'number' ? picture : { uri: picture }} style={styles.face} resizeMethod="resize" />
    ) : (
      <NoFace />
    )}
    <View style={styles.fill}>
      <Text style={styles.me}>{name}</Text>
      <Text style={kit.text}>{handle}</Text>
      {followers !== undefined && <Text style={kit.sub}>{`팔로워 ${countText(followers)}`}</Text>}
    </View>
  </View>
);

type NoProfileProps = { connection: Exclude<Connection, { state: 'on' }>; onConnect: () => void; onRetry: () => void };

const NoProfile = ({ connection, onConnect, onRetry }: NoProfileProps) => {
  const { title, body, steps, button } = noticeOf(connection);
  return (
    <>
      <View style={styles.profile}>
        <NoFace />
        <View style={styles.fill}>
          <Body style={kit.title}>{title.replace('\n', ' ')}</Body>
          <Body style={kit.sub}>{[body, ...steps].join('\n')}</Body>
        </View>
      </View>
      {button && <Button label={button.label} onPress={button.action === 'connect' ? onConnect : onRetry} />}
    </>
  );
};

// 저장한 것과 예약한 알림을 함께 지운다
function erase() {
  eraseAll();
  scheduleNotices([]);
}

type SwitchRowProps = {
  title: string;
  sub: string;
  value: boolean;
  onChange: (on: boolean) => void;
  // 글을 누르면 하는 일
  onPress?: () => void;
};

const SwitchRow = ({ title, sub, value, onChange, onPress }: SwitchRowProps) => (
  <View style={styles.line}>
    <Pressable style={styles.fill} onPress={onPress} disabled={!onPress} accessibilityRole={onPress && 'button'}>
      <Body style={kit.strong}>{title}</Body>
      <Body style={kit.sub}>{sub}</Body>
    </Pressable>
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ false: colors.line, true: colors.text }}
      thumbColor={colors.bg}
      accessibilityLabel={title}
    />
  </View>
);

// 휴대폰 설정에서 바꾸고 돌아오면 다시 읽는다
function usePermissions() {
  const [text, setText] = useState('');
  useEffect(() => {
    const read = async () => {
      const [photo, mic] = await Promise.all([getPermissionsAsync(true), getRecordingPermissionsAsync()]);
      setText(`갤러리 저장 ${photo.granted ? '켜짐' : '꺼짐'}, 마이크 ${mic.granted ? '켜짐' : '꺼짐'}`);
    };
    read();
    const subscription = AppState.addEventListener('change', (state) => state === 'active' && read());
    return () => subscription.remove();
  }, []);
  return text;
}

const PAY_NAME: Record<Pay, string> = { withheld: '세금 떼고 받기', invoice: '세금계산서' };

function memoryText(memory: Memory) {
  const [facts, rules] = [linesOf(memory, 'facts'), linesOf(memory, 'rules')];
  const parts = [
    memory.tone && `말투: ${memory.tone}`,
    facts.length > 0 && `나에 대해: ${facts.join(', ')}`,
    rules.length > 0 && `협찬 기준: ${rules.join(', ')}`,
    memory.refs.length > 0 && `레퍼런스 ${memory.refs.length}개`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join('\n') : '말투와 자주 묻는 것을 알려 주면 글이 나와 비슷해져요';
}

export default function MyScreen({ connection, onRetry, example, onExample, notices, onConnect, onOpen, onLogOut, onQuit, onBack }: MyProps) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const toast = useToast();
  const logOut = () =>
    dialog({
      title: '로그아웃할까요?',
      body: '만들던 릴스와 협찬은 이 휴대폰에 그대로 남아요.',
      action: { label: '로그아웃', onPress: onLogOut },
    });
  const quit = () =>
    dialog({
      title: '탈퇴할까요?',
      body: '계정과 함께 휴대폰에 저장한 릴스, 협찬, 일정, 비서의 기억이 사라지고 되살릴 수 없어요. 갤러리에 저장한 영상은 남아요.',
      action: {
        label: '탈퇴하기',
        onPress: async () => {
          if (await onQuit()) erase();
          else toast('탈퇴하지 못했어요. 인터넷을 확인하고 다시 해 주세요.');
        },
      },
    });
  const [used] = useState(usedBytes);
  const [memory] = useState(loadMemory);
  const channel = connection.state === 'on' ? connection.channel : null;
  const comments = channel?.status.comments;
  const noProfile = connection.state === 'on' ? missingPart(connection.channel, 'profile') : connection;
  const permissions = usePermissions();
  return (
    <Screen onBack={onBack} name="마이페이지">
      {channel?.profile && <Profile me={channel.profile} />}
      {noProfile && <NoProfile connection={noProfile} onConnect={onConnect} onRetry={onRetry} />}
      {channel?.profile && channel.status.profile.failed === 'disconnected' && (
        <PartFailed reason="disconnected" part="profile" onConnect={onConnect} onRetry={onRetry} />
      )}
      {/* 댓글이 없으면 홈에 댓글 제안이 없으므로, 받지 못한 이유로 가는 길을 여기에 둔다 */}
      {comments?.failed && comments.at === null && (
        <Row title={failureNotice(comments.failed, 'comments').title.replace('\n', ' ')} sub="누르면 이유와 할 일을 볼 수 있어요" onPress={() => onOpen('talk')} />
      )}
      <Section>비서</Section>
      <Row title="비서의 기억" sub={memoryText(memory)} onPress={() => onOpen('memory')} />
      <Row title="협찬비 받는 방식" right={memory.pay ? PAY_NAME[memory.pay] : '고르기'} onPress={() => onOpen('pay')} />
      <Section>앱</Section>
      <SwitchRow title="예시로 둘러보기" sub="예시 협찬, 댓글, 성과를 채워서 보여 줘요" value={example} onChange={onExample} />
      <SwitchRow
        title="마감과 입금 알림"
        sub={
          notices.blocked
            ? '휴대폰 설정에서 알림이 꺼져 있어 알려 줄 수 없어요. 누르면 설정을 열어요'
            : '답장과 게시 마감, 방문, 늦어진 입금을 알려 줘요'
        }
        value={notices.on}
        onChange={notices.blocked ? () => Linking.openSettings() : notices.turn}
        onPress={notices.blocked ? () => Linking.openSettings() : undefined}
      />
      <Row title="저장 공간" right={sizeText(used.works + used.model)} onPress={() => onOpen('storage')} />
      <Row title="휴대폰 권한" sub={permissions} onPress={() => Linking.openSettings()} />
      <Section>약관과 정보</Section>
      <Row title="이용약관" onPress={() => onOpen('terms')} />
      <Row title="개인정보 처리방침" onPress={() => onOpen('privacy')} />
      <Row title="오픈소스 라이선스" onPress={() => onOpen('licenses')} />
      <Section>계정</Section>
      <Row title="로그아웃" onPress={logOut} />
      <Row title="탈퇴하기" onPress={quit} />
      <Text style={[kit.sub, styles.version]}>{`I-KIT ${version}`}</Text>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

export function PayScreen({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  const [memory, setMemory] = useState(loadMemory);
  const rate = rateText(new Date());
  const ways: { pay: Pay | null; title: string; sub: string }[] = [
    { pay: 'withheld', title: PAY_NAME.withheld, sub: `사업자등록이 없으면 보통 브랜드가 ${rate}를 떼고 줘요` },
    { pay: 'invoice', title: PAY_NAME.invoice, sub: '사업자등록이 있으면 떼지 않고, 세금계산서를 써요' },
    { pay: null, title: '정하지 않기', sub: '계약한 금액만 보여 줘요' },
  ];
  const pick = (pay: Pay | null) => {
    const next = { ...memory, pay };
    saveMemory(next);
    setMemory(next);
  };
  return (
    <Screen onBack={onBack} headline={'협찬비를\n어떻게 받나요?'}>
      <View style={styles.list}>
        {ways.map(({ pay, title, sub }) => (
          <Row
            key={title}
            title={title}
            sub={sub}
            onPress={() => pick(pay)}
            end={<View style={styles.check}>{memory.pay === pay && <Check size={24} color={colors.text} accessibilityLabel="고름" />}</View>}
          />
        ))}
      </View>
      <Body style={[kit.sub, styles.note]}>
        떼는 비율은 2026년에 받는 돈은 3.3%, 2027년부터 받는 돈은 2.2%로 계산해요. 미리 내는 세금이라 다음 해 5월 종합소득세 신고 때 다시 맞춰요. 참고용 계산이에요.
      </Body>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

export type Work = { id: string; name: string; cover?: string };
type StorageProps = {
  // 만들고 있는 릴스와 촬영
  works: Work[];
  onDelete: (id: string) => void;
  onErased: () => void;
  onBack: () => void;
};

export function StorageScreen({ works, onDelete, onErased, onBack }: StorageProps) {
  const insets = useSafeAreaInsets();
  const dialog = useDialog();
  const toast = useToast();
  const [used, setUsed] = useState(usedBytes);
  const [sizes] = useState(() => Object.fromEntries(works.map(({ id }) => [id, workBytes(id)])));
  const bySize = [...works].sort((a, b) => sizes[b.id] - sizes[a.id]);
  const ask = (title: string, body: string, label: string, onPress: () => void) => dialog({ title, body, action: { label, onPress } });
  const dropWork = ({ id, name }: Work) =>
    ask('릴스를 지울까요?', `${name}에 넣은 내용이 사라져요. 갤러리의 영상은 그대로 있어요.`, '지우기', () => {
      onDelete(id);
      setUsed(usedBytes());
    });
  const dropModel = () =>
    ask('자동 자막 모델을 지울까요?', '자동 자막을 다시 쓸 때 내려받아야 해요.', '지우기', () => {
      eraseModel();
      setUsed(usedBytes());
    });
  const dropAll = () =>
    ask(
      '모두 지울까요?',
      '릴스와 촬영본, 직접 넣은 협찬과 일정, 비서의 기억이 사라지고 되살릴 수 없어요. 갤러리에 저장한 영상은 남아요.',
      '모두 지우기',
      () => {
        erase();
        toast('모두 지웠어요.');
        onErased();
      },
    );
  return (
    <Screen onBack={onBack} headline={`${sizeText(used.works + used.model)}를\n쓰고 있어요`}>
      <Section>릴스와 촬영본</Section>
      {bySize.map((work) => (
        <Row
          key={work.id}
          left={<Pic cover={work.cover} mark="대본" style={styles.cover} />}
          title={work.name}
          sub={sizeText(sizes[work.id])}
          end={<TrashButton name={work.name} onPress={() => dropWork(work)} />}
        />
      ))}
      {works.length === 0 && <Body style={kit.sub}>아직 만든 릴스가 없어요.</Body>}
      <Section>자동 자막</Section>
      <Row
        title="받아쓰기 모델"
        sub={used.model > 0 ? sizeText(used.model) : '자동 자막을 처음 쓸 때 내려받아요'}
        end={used.model > 0 ? <TrashButton name="받아쓰기 모델" onPress={dropModel} /> : undefined}
      />
      <Section>초기화</Section>
      <Row title="앱에 저장한 내용 모두 지우기" sub="협찬, 일정, 비서의 기억까지 지우고 처음으로 돌아가요" onPress={dropAll} />
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}

const FACE = 72;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.sm, marginBottom: space.lg },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2 },
  noFace: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.raised },
  me: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.hero, lineHeight: 32 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.hit + space.page, paddingVertical: space.sm },
  version: { marginTop: space.lg, marginBottom: space.md },
  note: { marginTop: space.lg },
  list: { marginTop: space.md },
  check: { width: 24 },
  cover: { width: 44, height: 58 },
});
