import { StyleSheet, Text, View } from 'react-native';
import { Clapperboard, EggFried, Link } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Row, Screen, Section } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { BEST, OTHER, VIEWS } from '../data/example';
import { colors, hand, space } from '../theme';

const CHART_HEIGHT = 72;
const WEEKDAYS = '일월화수목금토';

type Props = { example: boolean; onPlan: () => void; onConnect: () => void; onExample: () => void };

export default function StatsScreen({ example, onPlan, onConnect, onExample }: Props) {
  if (!example) {
    return (
      <Screen name="성과" headline={'잘된 릴스를\n찾아 줄게요'}>
        <View style={styles.box}>
          <Link size={24} color={colors.text} />
          <Button label="인스타그램 연결하기" onPress={onConnect} />
          <Text style={kit.sub}>연결하면 저장과 조회를 볼 수 있어요</Text>
        </View>
        <Button label="예시로 둘러보기" kind="secondary" onPress={onExample} />
      </Screen>
    );
  }
  const today = new Date().getDay();
  const max = Math.max(...VIEWS);
  return (
    <Screen name="성과" headline={`${BEST.name}가\n많이 저장됐어요`} example>
      <View style={styles.best}>
        <Pic icon={EggFried} style={styles.bestPic} />
        <View style={styles.fill}>
          <MarkedText style={kit.title}>{BEST.note.replace(/(\S+)$/, '*$1*')}</MarkedText>
          <Body style={kit.sub}>{BEST.when}</Body>
        </View>
      </View>
      <Button label="비서와 비슷한 릴스 기획하기" onPress={onPlan} />

      <Section>일별 조회</Section>
      <View style={styles.chart} accessible accessibilityLabel={`최근 7일 조회수. 오늘 ${VIEWS.at(-1)}만`}>
        {VIEWS.map((value, i) => {
          const last = i === VIEWS.length - 1;
          return (
            <View key={i} style={styles.day}>
              {last && <Text style={[kit.sub, styles.now, styles.value]}>{`${value}만`}</Text>}
              <View style={[styles.bar, { height: (value / max) * CHART_HEIGHT }, last && styles.lastBar]} />
              <Text style={[kit.sub, last && styles.now]}>{last ? '오늘' : WEEKDAYS[(today + i + 1) % VIEWS.length]}</Text>
            </View>
          );
        })}
      </View>
      <Row left={<Pic icon={Clapperboard} style={styles.otherPic} />} title={OTHER.name} sub={OTHER.note} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  best: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginVertical: space.md },
  bestPic: { width: 88, height: 96 },
  otherPic: { width: 44, height: 44 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginBottom: space.sm },
  day: { flex: 1, alignItems: 'center', gap: space.xs },
  bar: { alignSelf: 'stretch', ...hand.small, backgroundColor: colors.raised },
  lastBar: { backgroundColor: colors.accent },
  now: { color: colors.text },
  value: { width: 72, textAlign: 'center' },
  box: {
    alignItems: 'center',
    gap: space.lg,
    marginVertical: space.md,
    paddingVertical: space.xl,
    ...hand.card,
    backgroundColor: colors.surface,
  },
});
