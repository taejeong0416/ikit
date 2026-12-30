import { StyleSheet, Text, View } from 'react-native';

import { kit, Row, Screen, Section } from '../components/kit';
import { dateFrom, dayFrom, feeOf, isThisMonth, lateDays, latePay, monthPay, paid, sumOf, waitingPay, type Deal } from '../data/example';
import type { Pay } from '../data/storage';
import { afterTax, rateText, wonText } from '../data/tax';
import { colors, hand, space } from '../theme';

type Props = {
  deals: Deal[];
  pay: Pay | null;
  onPay: () => void;
  onOpenDeal: (dealId: string) => void;
  onBack: () => void;
};

export default function IncomeScreen({ deals, pay, onPay, onOpenDeal, onBack }: Props) {
  const { came, left } = monthPay(deals);
  const [waiting, late, done] = [waitingPay(deals), latePay(deals), paid(deals)];
  const coming = waiting.filter((deal) => lateDays(deal) === 0);
  const total = came + left;
  const month = `${new Date().getMonth() + 1}월`;
  const shown = total > 0 ? total : sumOf(waiting);
  // 입금일을 모르면 올리는 날에 받는 것으로 센다
  const paidOn = ({ payIn, postIn = 0 }: Deal) => dateFrom(payIn ?? postIn);
  // 세금을 떼고 받는 사람에게만 실제로 들어오는 돈을 적는다
  const net = (deal: Deal) =>
    pay === 'withheld' && deal.amount !== null && deal.payIn !== undefined ? `, ${rateText(paidOn(deal))} 떼고 ${wonText(afterTax(deal.amount, paidOn(deal)))}` : '';
  const counted = total > 0 ? [...waiting, ...done].filter((deal) => isThisMonth(deal)) : waiting;
  const rough = counted.some(({ payIn }) => payIn === undefined) ? '약 ' : '';
  const netSum = counted.reduce((sum, deal) => sum + (deal.amount === null ? 0 : afterTax(deal.amount, paidOn(deal))), 0);
  return (
    <Screen
      onBack={onBack}
      headline={total > 0 ? `${month}에 *${total}만 원*\n${left > 0 ? '들어와요' : '들어왔어요'}` : shown > 0 ? `받을 돈이\n*${shown}만 원* 있어요` : '받을 돈을\n확인해 보세요'}
    >
      {/* 한쪽만 있으면 제목과 같은 말이라 두지 않는다 */}
      {came > 0 && left > 0 && (
        <View style={styles.bar}>
          <View style={[styles.part, { flexGrow: came }]}>
            <Text style={kit.strong}>{`들어온 ${came}만`}</Text>
          </View>
          <View style={[styles.part, styles.left, { flexGrow: left }]}>
            <Text style={[kit.strong, styles.onLeft]}>{`남은 ${left}만 원`}</Text>
          </View>
        </View>
      )}
      {pay === 'withheld' && <Text style={[kit.text, styles.tax]}>{`세금을 떼면 ${rough}${wonText(netSum)}이에요`}</Text>}
      {pay === null && (
        <View style={styles.tax}>
          <Row title="세금을 떼고 받나요?" sub="알려 주면 실제로 들어올 돈도 보여 줄게요" onPress={onPay} />
        </View>
      )}

      {late.length > 0 && <Section>늦은 돈</Section>}
      {late.map((deal) => (
        <Row
          key={deal.id}
          title={deal.brand}
          sub={`${dayFrom(deal.payIn!)} 예정, ${lateDays(deal)}일 늦었어요${net(deal)}`}
          right={feeOf(deal)}
          onPress={() => onOpenDeal(deal.id)}
        />
      ))}
      {coming.length > 0 && <Section>들어올 돈</Section>}
      {coming.map((deal) => (
        <Row
          key={deal.id}
          title={deal.brand}
          sub={`${deal.payIn === undefined ? '입금일을 아직 몰라요' : `${dayFrom(deal.payIn)} 입금`}${net(deal)}`}
          right={feeOf(deal)}
          onPress={() => onOpenDeal(deal.id)}
        />
      ))}
      {done.length > 0 && <Section>들어온 돈</Section>}
      {done.map((deal) => (
        <Row
          key={deal.id}
          title={deal.brand}
          sub={`${deal.payIn === undefined ? '입금됐어요' : `${dayFrom(deal.payIn)} 입금`}${net(deal)}`}
          right={feeOf(deal)}
          onPress={() => onOpenDeal(deal.id)}
        />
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
