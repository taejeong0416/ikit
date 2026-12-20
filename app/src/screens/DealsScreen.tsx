import { StyleSheet, Text, View } from 'react-native';

import { kit, Row, Section, TabScreen } from '../components/kit';
import { DEALS, expectedIncome, type Deal } from '../data/example';
import type { Replies } from '../data/useReplies';
import { colors, fonts, fontSize, space } from '../theme';

type Props = { replies: Replies; onOpenDeal: (dealId: string) => void };

export default function DealsScreen({ replies, onOpenDeal }: Props) {
  const groups: { title: string; has: (deal: Deal) => boolean }[] = [
    { title: '답장할 제안', has: (deal) => deal.draft !== undefined && !replies.isSent(deal.id) },
    { title: '답을 기다리는 중', has: (deal) => deal.draft !== undefined && replies.isSent(deal.id) },
    { title: '만드는 중', has: (deal) => deal.stage === '제작' },
    { title: '입금을 기다리는 중', has: (deal) => deal.stage === '게시' },
    { title: '끝난 협찬', has: (deal) => deal.stage === '정산' },
  ];
  return (
    <TabScreen
      name="협찬"
      example
      headline={
        <View accessibilityRole="header" accessible>
          <Text style={kit.sub}>받을 돈</Text>
          <Text style={styles.money}>{`${expectedIncome()}만 원`}</Text>
        </View>
      }
    >
      {groups.map(({ title, has }) => {
        const deals = DEALS.filter(has);
        if (deals.length === 0) return null;
        return (
          <View key={title}>
            <Section>{title}</Section>
            {deals.map((deal) => (
              <Row
                key={deal.id}
                mark={deal.brand[0]}
                title={deal.brand}
                sub={deal.draft && replies.isSent(deal.id) ? '답장을 보냈어요' : deal.due}
                right={deal.fee}
                onPress={() => onOpenDeal(deal.id)}
              />
            ))}
          </View>
        );
      })}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  money: {
    marginBottom: space.xs,
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: fontSize.number,
    lineHeight: 48,
  },
});
