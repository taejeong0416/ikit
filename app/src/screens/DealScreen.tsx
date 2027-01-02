import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check as CheckIcon, ChevronDown, ChevronRight, CircleAlert, CircleHelp, Square, SquareCheck } from 'lucide-react-native';

import Button from '../components/Button';
import { DatePick } from '../components/Form';
import { Bubble, CheckLine, Flow, kit, Pic, Row, Screen, Section } from '../components/kit';
import { actsOf, conditionsOf, dropReasons, nextLabel, pastText, type Act } from '../data/deals';
import { dayFrom, feeOf, isFree, isVideo, lateDays, type Deal } from '../data/example';
import { dayKey } from '../data/plans';
import { countWord, isLeft, keptText, skippedIn, type Check } from '../data/suggestions';
import { colors, hand, size, space } from '../theme';

type Props = {
  deal: Deal;
  // 보낸 답장. 보내지 않았으면 null이다
  sent: string | null;
  // 답장하고 답을 기다리는지. 앱 밖에서 답장했으면 sent가 없다
  replied: boolean;
  cover: string | undefined;
  checks: Check[];
  // 완성본까지 만들었는지
  finished: boolean;
  // 이 협찬의 대본으로 찍고 있는지
  shooting: boolean;
  // 전에 하기로 한 비슷한 협찬
  past: Deal[];
  onAct: (act: Act) => void;
  // 직접 넣은 협찬에만 있다
  onUndrop?: () => void;
  onChange?: () => void;
  onBack: () => void;
};

const STEPS = ['답장', '만들기', '올리기', '입금'];
// 지금 단계. 모두 끝났으면 단계의 수와 같다
const STEP_OF = { 제안: 0, 방문: 1, 제작: 1, 게시: 3, 정산: 4 } as const;
// 누른 뒤 단계가 바뀌면 같은 자리에 다른 버튼이 온다. 두 번 눌러 두 단계를 넘기지 않게 한다
const TAP_MS = 600;

export default function DealScreen(props: Props) {
  const { deal, sent, replied, cover, checks, finished, shooting, past, onAct, onUndrop, onChange, onBack } = props;
  const [reading, setReading] = useState(false);
  const left = checks.filter(isLeft);
  const skipped = skippedIn(checks);
  const making = deal.stage === '제작';
  const dropped = deal.dropped !== undefined;
  const deciding = deal.stage === '제안' && !dropped;
  // 릴스가 있으면 꼭 넣을 것은 위의 확인 목록에 나온다
  const conditions = checks.length > 0 ? deal.facts : conditionsOf(deal);
  const asking = deciding && !replied;
  const free = isFree(deal);
  const late = lateDays(deal);
  const steps = free ? STEPS.slice(0, 3) : STEPS;
  const tapped = useRef(Date.now());
  const once = (run: () => void) => () => {
    if (Date.now() - tapped.current < TAP_MS) return;
    tapped.current = Date.now();
    run();
  };
  const { main, side, more } = dropped ? { more: [] } : actsOf(deal, { replied, reel: cover !== undefined, shoot: shooting, finished });
  const labels: Record<Act, string> = {
    reply: replied ? '답장 다시 쓰기' : '비서와 답장 쓰기',
    answered: '이미 답장했어요',
    next: nextLabel(deal),
    again: '다시 온 글 넣기',
    edit: cover ? '이어서 편집' : '영상 고르기',
    script: '비서와 대본 쓰기',
    shoot: '찍던 릴스 열기',
    publish: '올릴 준비하기',
    draft: '초안 보냈어요',
    payday: deal.payIn === undefined ? '입금일 적기' : '입금일 고치기',
    askPay: late > 0 ? '입금 확인 글 쓰기' : '입금일 묻는 글 쓰기',
    drop: deciding ? '안 할래요' : '안 하기로 했어요',
  };
  const button = (act: Act, kind: 'primary' | 'secondary', small = false) => (
    <Button key={act} label={labels[act]} kind={kind} small={small} onPress={once(() => onAct(act))} />
  );
  const drafting = (making || deal.stage === '방문') && !dropped && deal.draftIn !== undefined;

  const headline = dropped
    ? '안 하기로 한\n협찬이에요'
    : asking
    ? !deal.original
      ? '답장할\n제안이에요'
      : deal.asks.length > 0
      ? `*${countWord(deal.asks.length)} 가지*만 더\n물어보면 돼요`
      : '조건이 다\n적혀 있어요'
    : deal.stage === '제안'
      ? '답장을 보냈어요'
      : late > 0
        ? `입금이\n*${late}일* 늦었어요`
      : !making
        ? deal.due.replace(/^(\d+월 \d+일|오늘|내일)/, '*$1*')
        : finished && skipped === 0
          ? '완성본을\n만들었어요'
          : !cover && shooting
            ? '찍은 영상을\n넣어 주세요'
          : !cover && !isVideo(deal)
            ? '올리고 나면\n알려 주세요'
          : !cover
            ? '영상을 고르면\n바로 만들어요'
            : left.length > 0
              ? `*${countWord(left.length)} 가지*만\n더 지키면 돼요`
              : keptText(skipped, '\n');

  return (
    <Screen
      onBack={onBack}
      action={onChange && <Button label="고치기" kind="text" small onPress={onChange} />}
      headline={headline}
      above={
        <View style={styles.head}>
          <Text style={kit.strong}>{deal.brand}</Text>
          <Text style={kit.sub}>{`${feeOf(deal)}, ${making || asking ? deal.due : deal.work}`}</Text>
          {drafting && (
            <Text style={kit.sub}>{deal.draftSent ? '초안을 보냈어요' : `${deal.draftIn === 0 ? '오늘' : deal.draftIn === 1 ? '내일' : dayFrom(deal.draftIn!)}까지 초안 보내기`}</Text>
          )}
          {dropped && <Text style={kit.sub}>{`이유: ${deal.dropped}`}</Text>}
          {deal.original && (
            <Pressable
              style={styles.more}
              onPress={() => setReading(!reading)}
              accessibilityRole="button"
              accessibilityState={{ expanded: reading }}
            >
              <Text style={kit.strong}>받은 글 보기</Text>
              {reading ? <ChevronDown size={20} color={colors.text} /> : <ChevronRight size={20} color={colors.text} />}
            </Pressable>
          )}
          {reading && <Bubble>{deal.original!}</Bubble>}
        </View>
      }
      footer={
        dropped ? (
          onUndrop && <Button label="다시 하기로 했어요" kind="secondary" onPress={once(onUndrop)} />
        ) : (
          main && (
            <View style={styles.two}>
              {side && button(side, 'secondary')}
              <View style={styles.fill}>{button(main, 'primary')}</View>
            </View>
          )
        )
      }
    >
      {cover && <Pic cover={cover} style={styles.cover} />}
      {deal.stage !== '제안' && (
        <View style={styles.flow}>
          <Flow steps={steps} now={Math.min(STEP_OF[deal.stage], steps.length)} />
        </View>
      )}
      {sent !== null && (
        <View style={styles.sent}>
          <Text style={[kit.sub, kit.right]}>보낸 답장</Text>
          <Bubble mine>{sent}</Bubble>
        </View>
      )}
      {deciding && deal.against && <Section>내 기준과 달라요</Section>}
      {deciding &&
        deal.against?.map((text) => (
          <CheckLine key={text} icon={CircleAlert} strong>
            {text}
          </CheckLine>
        ))}
      <View style={styles.list}>
        {asking && deal.asks.map((text) => (
          <CheckLine key={text} icon={CircleHelp} strong>
            {text}
          </CheckLine>
        ))}
        {checks.map((check) => (
          <CheckLine key={check.text} icon={check.done ? SquareCheck : Square} strong={isLeft(check)} dim={check.skipped} end={check.skipped ? '넘김' : undefined}>
            {check.text}
          </CheckLine>
        ))}
      </View>
      {conditions.length > 0 && <Section>{deal.original ? '받은 글에서 확인했어요' : '조건'}</Section>}
      {conditions.map((text) => (
        <CheckLine key={text} icon={CheckIcon}>
          {text}
        </CheckLine>
      ))}
      {deciding && past.length > 0 && <Section>비슷한 협찬은 이렇게 정했어요</Section>}
      {deciding && past.map((one) => <Row key={one.id} title={one.brand} sub={pastText(one)} right={feeOf(one)} />)}
      {more.length > 0 && <View style={styles.others}>{more.map((act) => button(act, 'secondary', true))}</View>}
    </Screen>
  );
}

type PaydayProps = { deal: Deal; date: string | null; onPick: (date: string | null) => void; onUndo?: () => void; onBack: () => void };

// 올린 뒤에 입금 예정일을 묻고, 입금된 뒤에는 들어온 날을 고친다. onUndo는 앞 단계로 되돌린다
export function PaydayScreen({ deal, date, onPick, onUndo, onBack }: PaydayProps) {
  const [picked, setPicked] = useState(date);
  const paid = deal.stage === '정산';
  const early = paid && picked !== null && picked > dayKey(new Date());
  return (
    <Screen
      onBack={onBack}
      headline={paid ? '협찬비가 언제\n들어왔나요?' : '협찬비는 언제\n들어오나요?'}
      above={<Text style={kit.strong}>{`${deal.brand}, ${feeOf(deal)}`}</Text>}
      footer={<Button label="이 날로 적기" disabled={picked === null || early} onPress={() => picked && onPick(picked)} />}
    >
      <Text style={kit.sub}>{paid ? '오늘이나 지난 날을 골라 주세요.' : '그날이 지나도 안 들어오면 알려 줄게요.'}</Text>
      <View style={styles.list}>
        <DatePick date={picked} onPick={setPicked} />
      </View>
      <View style={styles.others}>
        {!paid && <Button label="아직 몰라요" kind="secondary" small onPress={() => onPick(null)} />}
        {onUndo && <Button label={paid ? '아직 안 들어왔어요' : '아직 안 올렸어요'} kind="secondary" small onPress={onUndo} />}
      </View>
    </Screen>
  );
}

type DropProps = { sent: boolean; agreed: boolean; onPick: (why: string) => void; onBack: () => void };

export const DropScreen = ({ sent, agreed, onPick, onBack }: DropProps) => (
  <Screen onBack={onBack} headline={'왜 안 하기로\n했나요?'}>
    <View style={styles.list}>
      {dropReasons(sent, agreed).map((why) => (
        <Row key={why} title={why} onPress={() => onPick(why)} />
      ))}
    </View>
    <Text style={kit.sub}>다음 제안을 볼 때 비서가 참고해요</Text>
  </Screen>
);

const styles = StyleSheet.create({
  head: { marginBottom: space.md },
  more: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.hit, alignSelf: 'flex-start' },
  cover: { height: 220, marginTop: space.lg, ...hand.card },
  flow: { marginTop: space.lg },
  sent: { gap: space.sm, marginTop: space.lg },
  list: { marginTop: space.md },
  fill: { flex: 1 },
  two: { flexDirection: 'row', gap: space.sm },
  others: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm, rowGap: space.md, marginTop: space.xl },
});
