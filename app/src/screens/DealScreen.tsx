import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check as CheckIcon, ChevronDown, ChevronRight, CircleHelp, Square, SquareCheck } from 'lucide-react-native';

import Button from '../components/Button';
import { Bubble, CheckLine, Flow, kit, Pic, Screen, Section } from '../components/kit';
import { feeOf, type Deal } from '../data/example';
import { countWord, type Check } from '../data/suggestions';
import { colors, hand, size, space } from '../theme';

type Props = {
  deal: Deal;
  // 보낸 답장. 보내지 않았으면 null이다
  sent: string | null;
  cover: string | undefined;
  checks: Check[];
  // 완성본까지 만들었는지
  finished: boolean;
  onReply: () => void;
  onEdit: () => void;
  onBack: () => void;
};

const STEPS = ['답장', '만들기', '게시', '입금'];
const STEP_OF = { 제안: 0, 방문: 1, 제작: 1, 게시: 3, 정산: 3 } as const;

export default function DealScreen({ deal, sent, cover, checks, finished, onReply, onEdit, onBack }: Props) {
  const [reading, setReading] = useState(false);
  const left = checks.filter((check) => !check.done);
  const making = deal.stage === '제작';
  const asking = deal.stage === '제안' && sent === null;

  const headline = asking
    ? `*${countWord(deal.asks.length)} 가지*만 더\n물어보면 돼요`
    : sent !== null
      ? '답장을 보냈어요'
      : !making
        ? deal.due.replace(/^(\S+ \S+)/, '*$1*')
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
      example
      headline={headline}
      above={
        <View style={styles.head}>
          <Text style={kit.strong}>{deal.brand}</Text>
          <Text style={kit.sub}>{making ? `${feeOf(deal)}, ${deal.due}` : asking ? deal.due : `${feeOf(deal)}, ${deal.work}`}</Text>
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
        asking ? (
          <Button label="비서와 답장 쓰기" onPress={onReply} />
        ) : (
          making && <Button label={cover ? '이어서 편집' : '영상 고르기'} onPress={onEdit} />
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
        {checks.map(({ text, done }) => (
          <CheckLine key={text} icon={done ? SquareCheck : Square} strong={!done} dim={done}>
            {text}
          </CheckLine>
        ))}
      </View>
      <Section>{deal.original ? '받은 글에서 확인했어요' : '조건'}</Section>
      {deal.facts.map((text) => (
        <CheckLine key={text} icon={CheckIcon}>
          {text}
        </CheckLine>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { marginBottom: space.md },
  more: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: size.hit, alignSelf: 'flex-start' },
  cover: { height: 220, marginTop: space.lg, ...hand.card },
  flow: { marginTop: space.lg },
  sent: { gap: space.sm, marginTop: space.lg },
  list: { marginTop: space.md },
});
