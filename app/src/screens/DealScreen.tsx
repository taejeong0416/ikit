import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check as CheckIcon, ChevronDown, ChevronRight, CircleHelp, Square, SquareCheck } from 'lucide-react-native';

import Button from '../components/Button';
import { Bubble, CheckLine, Flow, kit, Pic, Row, Screen, Section } from '../components/kit';
import { dropReasons, NEXT_STEP } from '../data/deals';
import { feeOf, type Deal } from '../data/example';
import { countWord, isLeft, type Check } from '../data/suggestions';
import { colors, hand, size, space } from '../theme';

type Props = {
  deal: Deal;
  // 보낸 답장. 보내지 않았으면 null이다
  sent: string | null;
  cover: string | undefined;
  checks: Check[];
  // 완성본까지 만들었는지
  finished: boolean;
  // 전에 하기로 한 비슷한 협찬
  past: Deal[];
  onReply: () => void;
  onEdit: () => void;
  // 직접 넣은 협찬에만 있다
  onNext?: () => void;
  // 안 하기로 하거나 다시 하기로 한다
  onDrop?: () => void;
  onUndrop?: () => void;
  onChange?: () => void;
  onBack: () => void;
};

const STEPS = ['답장', '만들기', '게시', '입금'];
const STEP_OF = { 제안: 0, 방문: 1, 제작: 1, 게시: 3, 정산: 3 } as const;

export default function DealScreen(props: Props) {
  const { deal, sent, cover, checks, finished, past, onReply, onEdit, onNext, onDrop, onUndrop, onChange, onBack } = props;
  const [reading, setReading] = useState(false);
  const left = checks.filter(isLeft);
  const making = deal.stage === '제작';
  const dropped = deal.dropped !== undefined;
  const asking = deal.stage === '제안' && sent === null && !dropped;
  const next = asking || dropped ? undefined : NEXT_STEP[deal.stage];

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
      : !making
        ? deal.due.replace(/^(\d+월 \d+일|오늘|내일)/, '*$1*')
        : finished
          ? '완성본을\n만들었어요'
          : !cover
            ? '영상을 고르면\n바로 만들어요'
            : left.length > 0
              ? `*${countWord(left.length)} 가지*만\n더 지키면 돼요`
              : '조건을 다\n지켰어요';

  return (
    <Screen
      onBack={onBack}
      action={onChange && <Button label="고치기" kind="text" small onPress={onChange} />}
      headline={headline}
      above={
        <View style={styles.head}>
          <Text style={kit.strong}>{deal.brand}</Text>
          <Text style={kit.sub}>{making ? `${feeOf(deal)}, ${deal.due}` : asking ? deal.due : `${feeOf(deal)}, ${deal.work}`}</Text>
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
          onUndrop && <Button label="다시 하기로 했어요" kind="secondary" onPress={onUndrop} />
        ) : asking ? (
          <View style={styles.two}>
            {onDrop && <Button label="안 할래요" kind="secondary" onPress={onDrop} />}
            <View style={styles.fill}>
              <Button label="비서와 답장 쓰기" onPress={onReply} />
            </View>
          </View>
        ) : making ? (
          <View style={styles.two}>
            {next && onNext && <Button label={next.label} kind="secondary" onPress={onNext} />}
            <View style={styles.fill}>
              <Button label={cover ? '이어서 편집' : '영상 고르기'} onPress={onEdit} />
            </View>
          </View>
        ) : (
          next &&
          onNext && (
            <View style={styles.two}>
              {deal.stage === '제안' && onDrop && <Button label="안 할래요" kind="secondary" onPress={onDrop} />}
              <View style={styles.fill}>
                <Button label={next.label} onPress={onNext} />
              </View>
            </View>
          )
        )
      }
    >
      {cover && <Pic cover={cover} style={styles.cover} />}
      {deal.stage !== '제안' && (
        <View style={styles.flow}>
          <Flow steps={STEPS} now={STEP_OF[deal.stage]} />
        </View>
      )}
      {sent !== null && (
        <View style={styles.sent}>
          <Text style={[kit.sub, kit.right]}>보낸 답장</Text>
          <Bubble mine>{sent}</Bubble>
        </View>
      )}
      <View style={styles.list}>
        {asking && deal.asks.map((text) => (
          <CheckLine key={text} icon={CircleHelp} strong>
            {text}
          </CheckLine>
        ))}
        {checks.map((check) => (
          <CheckLine key={check.text} icon={check.done ? SquareCheck : Square} strong={isLeft(check)} dim={!isLeft(check)}>
            {check.text}
          </CheckLine>
        ))}
      </View>
      {asking && past.length > 0 && <Section>전에는 이렇게 받았어요</Section>}
      {asking && past.map((one) => <Row key={one.id} title={one.brand} sub={one.work} right={feeOf(one)} />)}
      {deal.facts.length > 0 && <Section>{deal.original ? '받은 글에서 확인했어요' : '조건'}</Section>}
      {deal.facts.map((text) => (
        <CheckLine key={text} icon={CheckIcon}>
          {text}
        </CheckLine>
      ))}
    </Screen>
  );
}

type DropProps = { sent: boolean; onPick: (why: string) => void; onBack: () => void };

export const DropScreen = ({ sent, onPick, onBack }: DropProps) => (
  <Screen onBack={onBack} headline={'왜 안 하기로\n했나요?'}>
    <View style={styles.list}>
      {dropReasons(sent).map((why) => (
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
});
