import { Pressable, StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Dot, kit, Label, Segments, TabScreen } from '../components/kit';
import { useNotReady } from '../components/Toast';
import { dayFrom, DEALS, SCHEDULE, STAGES, type Stage } from '../data/example';
import { space } from '../theme';

type Props = { stage: Stage; onStage: (stage: Stage) => void; onOpenDeal: (dealId: string) => void };

export default function DealsScreen({ stage, onStage, onOpenDeal }: Props) {
  const notReady = useNotReady();
  return (
    <TabScreen
      title="협찬"
      example
      right={<Button label="제안 추가" small kind="outline" onPress={notReady} />}
      top={
        <Segments
          items={STAGES}
          count={(item) => DEALS.filter((deal) => deal.stage === item).length}
          value={stage}
          onChange={onStage}
        />
      }
    >
      {DEALS.filter((deal) => deal.stage === stage).map((deal) => (
        <Pressable key={deal.id} style={kit.card} onPress={() => onOpenDeal(deal.id)} accessibilityRole="button">
          <View style={kit.between}>
            <Text style={kit.cardTitle}>{deal.brand}</Text>
            <Text style={kit.cardTitle}>{deal.fee}</Text>
          </View>
          <Text style={kit.sub}>{`${deal.work}, ${deal.due}`}</Text>
          <View style={kit.between}>
            <Text style={kit.sub}>{deal.source}</Text>
            {deal.urgent ? <Dot tone="accent">{deal.status}</Dot> : <Text style={kit.sub}>{deal.status}</Text>}
          </View>
        </Pressable>
      ))}

      <View style={[kit.card, styles.money]}>
        <Text style={kit.sub}>입금 예정</Text>
        <Text style={[kit.cardTitle, styles.fill]}>120만 원</Text>
        <Text style={kit.sub}>{dayFrom(7)}</Text>
      </View>

      <Label>다가오는 일정</Label>
      {SCHEDULE.map(({ day, text }) => (
        <View key={text} style={styles.plan}>
          <Text style={[kit.sub, styles.day]}>{day}</Text>
          <Text style={kit.text}>{text}</Text>
        </View>
      ))}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  money: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: 'transparent' },
  plan: { flexDirection: 'row', alignItems: 'center' },
  day: { width: 80 },
});
