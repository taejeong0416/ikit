import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, kit, Section, TabScreen } from '../components/kit';
import { CHANNELS, VIEWS } from '../data/example';
import { colors, fonts, fontSize, radius, space } from '../theme';

const CHART_HEIGHT = 132;
const WEEKDAYS = '일월화수목금토';

export default function StatsScreen({ onMake }: { onMake: () => void }) {
  const today = new Date().getDay();
  const max = Math.max(...VIEWS);
  return (
    <TabScreen name="성과" headline={'이번 주 조회가\n32% 늘었어요'} example>
      <View style={styles.chart} accessible accessibilityLabel={`일별 조회수. 오늘 ${VIEWS[VIEWS.length - 1]}만`}>
        {VIEWS.map((value, i) => {
          const last = i === VIEWS.length - 1;
          return (
            <View key={i} style={styles.day}>
              {last && <Text style={[kit.strong, styles.value]}>{`${value}만`}</Text>}
              <View style={[styles.bar, { height: (value / max) * CHART_HEIGHT }, last && styles.lastBar]} />
              <Text style={[kit.sub, last && styles.lastDay]}>
                {last ? '오늘' : WEEKDAYS[(today + i + 1) % VIEWS.length]}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.reason}>
        <Text style={styles.title}>수납 전후 비교 릴스 덕분이에요</Text>
        <Body>저장이 3,412회로 평소의 2.1배예요. 첫 3초에 정리된 방을 먼저 보여 줬어요.</Body>
        <View style={styles.action}>
          <Button label="비슷한 릴스 만들기" kind="secondary" onPress={onMake} />
        </View>
      </View>

      <Section>채널별 조회</Section>
      {CHANNELS.map(({ name, views, change }) => (
        <View key={name} style={styles.channel}>
          <Text style={[kit.text, styles.fill]}>{name}</Text>
          <Text style={kit.strong}>{views}</Text>
          <Text style={[kit.sub, styles.change]}>{change}</Text>
        </View>
      ))}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, marginTop: space.xl },
  day: { flex: 1, alignItems: 'center', gap: space.xs },
  value: { width: 64, textAlign: 'center' },
  bar: { alignSelf: 'stretch', borderRadius: radius.sm, backgroundColor: colors.line },
  lastBar: { backgroundColor: colors.accent },
  lastDay: { color: colors.text },
  reason: {
    gap: space.sm,
    marginTop: space.xl,
    padding: space.page,
    borderRadius: space.page,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.large, lineHeight: 26 },
  action: { marginTop: space.sm },
  channel: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  change: { width: 56, textAlign: 'right' },
});
