import { StyleSheet, Text, View } from 'react-native';

import { kit, Row, Screen, Section } from '../components/kit';
import { dayFrom, feeOf, monthPay, paid, sumOf, waitingPay, type Deal } from '../data/example';
import { colors, hand, space } from '../theme';

const TAX = 0.033;

type Props = { deals: Deal[]; onOpenDeal: (dealId: string) => void; onBack: () => void };

export default function IncomeScreen({ deals, onOpenDeal, onBack }: Props) {
  const { came, left } = monthPay(deals);
  const [waiting, done] = [waitingPay(deals), paid(deals)];
  const total = came + left;
  const month = `${new Date().getMonth() + 1}월`;
  const shown = total > 0 ? total : sumOf(waiting);
  const afterTax = Math.round(shown * 10000 * (1 - TAX)).toLocaleString('ko-KR');
  return (
    <Screen
      onBack={onBack}
      headline={total > 0 ? `${month}에 *${total}만 원*\n들어와요` : `받을 돈이\n*${shown}만 원* 있어요`}
    >
      {total > 0 && (
        <View style={styles.bar}>
          {came > 0 && (
            <View style={[styles.part, { flexGrow: came }]}>
              <Text style={kit.strong}>{`들어온 ${came}만`}</Text>
            </View>
          )}
          {left > 0 && (
            <View style={[styles.part, styles.left, { flexGrow: left }]}>
              <Text style={[kit.strong, styles.onLeft]}>{`남은 ${left}만 원`}</Text>
            </View>
          )}
        </View>
      )}
      <Text style={[kit.sub, styles.tax]}>{`세금 3.3%를 떼면 ${afterTax}원이에요`}</Text>

      {waiting.length > 0 && <Section>들어올 돈</Section>}
      {waiting.map((deal) => (
        <Row
          key={deal.id}
          title={deal.brand}
          sub={deal.payIn === undefined ? '입금일을 아직 몰라요' : `${dayFrom(deal.payIn)} 입금`}
          right={feeOf(deal)}
          onPress={() => onOpenDeal(deal.id)}
        />
      ))}
      {done.length > 0 && <Section>들어온 돈</Section>}
      {done.map((deal) => (
        <Row key={deal.id} title={deal.brand} sub={deal.payIn === undefined ? '입금됐어요' : dayFrom(deal.payIn)} right={feeOf(deal)} onPress={() => onOpenDeal(deal.id)} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', gap: space.xs, marginTop: space.lg },
  part: { minHeight: 40, justifyContent: 'center', paddingHorizontal: space.md, ...hand.small, backgroundColor: colors.raised },
  left: { backgroundColor: colors.accent },
  onLeft: { color: colors.onAccent },
  tax: { marginTop: space.sm },
});
