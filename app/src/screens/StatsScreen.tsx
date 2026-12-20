import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import Button from '../components/Button';
import { AiLabel, kit, TabScreen } from '../components/kit';
import { useNotReady } from '../components/Toast';
import { dayFrom, VIEWS } from '../data/example';
import { colors, fonts, fontSize, size, space } from '../theme';

const HEIGHT = 168;
const LEFT = 28;
const TOP = 12;
const BOTTOM = 24;
const GRID = [0, 10, 20];
const MAX = 20;
const DAYS = VIEWS.instagram.length;

function Chart({ width }: { width: number }) {
  // 마지막 점과 날짜 글자가 잘리지 않게 오른쪽을 비운다
  const x = (i: number) => LEFT + space.sm + (i * (width - LEFT - space.xl)) / (DAYS - 1);
  const y = (value: number) => TOP + (1 - value / MAX) * (HEIGHT - TOP - BOTTOM);
  const points = (values: number[]) => values.map((value, i) => `${x(i)},${y(value)}`).join(' ');
  const label = { fill: colors.sub, fontSize: 12, fontFamily: fonts.regular } as const;
  return (
    <Svg width={width} height={HEIGHT} accessibilityLabel="최근 7일 일별 조회수 그래프">
      {GRID.map((value) => (
        <Line key={value} x1={LEFT} x2={width} y1={y(value)} y2={y(value)} stroke={colors.hairline} strokeWidth={1} />
      ))}
      {GRID.map((value) => (
        <SvgText key={value} x={0} y={y(value) + 4} {...label}>
          {value}
        </SvgText>
      ))}
      {VIEWS.instagram.map((_, i) => (
        <SvgText key={i} x={x(i)} y={HEIGHT - 4} textAnchor="middle" {...label}>
          {dayFrom(i - DAYS + 1).split(' ')[1]}
        </SvgText>
      ))}
      <Polyline points={points(VIEWS.tiktok)} fill="none" stroke={colors.sample} strokeWidth={2} />
      <Polyline points={points(VIEWS.youtube)} fill="none" stroke={colors.sub} strokeWidth={2} strokeDasharray="4 4" />
      <Polyline points={points(VIEWS.instagram)} fill="none" stroke={colors.accent} strokeWidth={3} />
      <Circle cx={x(DAYS - 1)} cy={y(VIEWS.instagram[DAYS - 1])} r={4} fill={colors.accent} />
    </Svg>
  );
}

const KEYS = [
  { name: '인스타그램', color: colors.accent, dashed: false },
  { name: '유튜브', color: colors.sub, dashed: true },
  { name: '틱톡', color: colors.sample, dashed: false },
];

export default function StatsScreen() {
  const notReady = useNotReady();
  const { width } = useWindowDimensions();
  return (
    <TabScreen title="성과" example right={<Button label="최근 7일" small kind="outline" onPress={notReady} />}>
      <View>
        <Text style={kit.sub}>인스타그램 조회</Text>
        <Text style={styles.hero}>82.4만</Text>
        <Text style={kit.sub}>지난 7일보다 32% 늘었어요</Text>
      </View>

      <View>
        <View style={styles.keys}>
          <Text style={kit.sub}>일별 조회수, 만</Text>
          <View style={styles.legend}>
            {KEYS.map(({ name, color, dashed }) => (
              <View key={name} style={styles.key}>
                <Svg width={14} height={2}>
                  <Line x1={0} x2={14} y1={1} y2={1} stroke={color} strokeWidth={2} strokeDasharray={dashed ? '4 3' : undefined} />
                </Svg>
                <Text style={kit.sub}>{name}</Text>
              </View>
            ))}
          </View>
        </View>
        <Chart width={width - 2 * space.lg} />
      </View>

      <View>
        {[
          ['유튜브 조회', '47.1만', '+18%'],
          ['틱톡 조회', '21.9만', '+6%'],
        ].map(([name, value, change]) => (
          <View key={name} style={styles.metric}>
            <Text style={[kit.text, styles.fill]}>{name}</Text>
            <Text style={kit.strong}>{value}</Text>
            <Text style={[kit.sub, styles.change]}>{change}</Text>
          </View>
        ))}
      </View>

      <View style={kit.card}>
        <AiLabel>조회가 늘어난 이유</AiLabel>
        <Text style={kit.text}>
          {`${dayFrom(-1)} '자취방 수납 전후 비교'가 저장 3,412회로 평균의 2.1배였어요. 첫 3초에 정리된 결과를 먼저 보여 줬어요.`}
        </Text>
        <View style={styles.start}>
          <Button label="같은 구성으로 기획하기" small kind="outline" onPress={notReady} />
        </View>
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: fontSize.hero,
    lineHeight: 44,
    fontVariant: ['tabular-nums'],
  },
  keys: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.xs },
  legend: { flexDirection: 'row', gap: space.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  metric: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.hit,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  change: { width: 56, textAlign: 'right' },
  start: { alignSelf: 'flex-start' },
});
