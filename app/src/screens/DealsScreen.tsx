import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { kit, Row, Section, TabScreen } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { DEALS, expectedIncome, incomes, type Deal } from '../data/example';
import type { Replies } from '../data/useReplies';
import { colors, fonts, fontSize, hand, outline, space } from '../theme';

type Props = {
  replies: Replies;
  // 편집을 시작한 릴스의 커버
  coverOf: (dealId: string) => string | undefined;
  onOpenDeal: (dealId: string) => void;
};

export default function DealsScreen({ replies, coverOf, onOpenDeal }: Props) {
  const offers = DEALS.filter((deal) => deal.draft !== undefined && !replies.isSent(deal.id));
  const groups: { title: string; has: (deal: Deal) => boolean }[] = [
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
        <View>
          <Text style={kit.sub}>받을 돈</Text>
          <MarkedText style={styles.money}>{`*${expectedIncome()}만 원*`}</MarkedText>
        </View>
      }
    >
      {/* 금액만큼 나눈 막대 */}
      <View style={styles.shares}>
        {incomes().map(({ deal, amount }, i) => (
          <Pressable
            key={deal.id}
            style={[styles.share, { flex: amount }, i === 0 && styles.most]}
            onPress={() => onOpenDeal(deal.id)}
            accessibilityRole="button"
          >
            <Text style={[styles.shareName, i === 0 && styles.onMost]} numberOfLines={1}>
              {deal.brand}
            </Text>
            <Text style={[kit.strong, i === 0 && styles.onMost]} numberOfLines={1}>
              {deal.fee}
            </Text>
          </Pressable>
        ))}
      </View>

      {offers.length > 0 && (
        <>
          <Section>답장할 제안</Section>
          <ScrollView
            horizontal
            style={styles.offers}
            contentContainerStyle={styles.offerRow}
            showsHorizontalScrollIndicator={false}
          >
            {offers.map((deal) => (
              <Pressable
                key={deal.id}
                style={({ pressed }) => [kit.card, styles.offer, pressed && styles.pressed]}
                onPress={() => onOpenDeal(deal.id)}
                accessibilityRole="button"
              >
                <Text style={kit.strong}>{deal.brand}</Text>
                <View>
                  <Text style={styles.fee}>{deal.fee}</Text>
                  <Text style={kit.sub}>{deal.due}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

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
                cover={coverOf(deal.id)}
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
  money: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.number, lineHeight: 48 },
  shares: { flexDirection: 'row', gap: space.xs, marginTop: space.page },
  share: { paddingHorizontal: space.md, paddingVertical: 10, ...outline, ...hand.button },
  most: { borderColor: colors.accent, backgroundColor: colors.accent },
  onMost: { color: colors.onAccent },
  shareName: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  offers: { marginTop: space.sm, marginHorizontal: -space.page },
  offerRow: { gap: space.sm, paddingHorizontal: space.page },
  offer: { width: 172, height: 148, justifyContent: 'space-between', padding: space.lg },
  fee: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.hero, lineHeight: 32 },
  pressed: { opacity: 0.6 },
});
