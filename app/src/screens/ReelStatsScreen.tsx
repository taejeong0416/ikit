import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { COVERS } from '../data/covers';
import { canRemake } from '../data/dialogs';
import { dayFrom, POSTS } from '../data/example';
import { compare, groupName, METRIC_NAMES, rankOf, readPost, tagOf, withGa, type Metric } from '../data/insights';
import { colors, space } from '../theme';

const withUnit = (metric: Metric, value: number) => `${Math.round(value)}${metric === 'kept' ? '%' : metric === 'watch' ? '초' : ''}`;

type Props = { id: string; onPlan: () => void; onAsk: () => void; onBack: () => void };

export default function ReelStatsScreen({ id, onPlan, onAsk, onBack }: Props) {
  const post = POSTS.find((one) => one.id === id)!;
  const tag = tagOf(post, POSTS);
  const rank = tag && `${withGa(tag.metric)} ${groupName(post, POSTS)} 10개 중 *${rankOf(post, tag.metric, POSTS)}위*`;
  return (
    <Screen
      onBack={onBack}
      headline={post.name}
      footer={<Button label={canRemake(id) ? '첫 장면 바꿔 다시 만들기' : '비서와 비슷한 릴스 기획하기'} onPress={onPlan} />}
    >
      <View style={styles.head}>
        <Pic cover={COVERS[id]} style={styles.pic} />
        <View style={styles.rank}>
          <Text style={kit.sub}>{`${dayFrom(-post.ago)}에 올림`}</Text>
          <MarkedText style={kit.title}>{rank ?? '평소와 비슷해요'}</MarkedText>
        </View>
      </View>
      <Body>{readPost(post, POSTS).text}</Body>
      <View style={styles.ask}>
        <Button label="왜 그런지 물어보기" kind="secondary" small onPress={onAsk} />
      </View>
      <View style={styles.list}>
        {compare(post, POSTS).map(({ metric, value, usual, farthest }) => {
          // 큰 쪽이 막대의 85%까지 찬다
          const full = metric === 'kept' ? 100 : Math.max(value, usual) / 0.85;
          return (
            <View
              key={metric}
              accessible
              accessibilityLabel={`${METRIC_NAMES[metric]} ${withUnit(metric, value)}, 평소 ${withUnit(metric, usual)}`}
            >
              <View style={styles.line}>
                <Text style={kit.strong}>{METRIC_NAMES[metric]}</Text>
                <Text style={kit.strong}>{withUnit(metric, value)}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.bar, farthest && styles.far, { width: `${(value / full) * 100}%` }]} />
                <View style={[styles.usual, { left: `${(usual / full) * 100}%` }]} />
              </View>
              <Text style={kit.sub}>{`평소 ${withUnit(metric, usual)}`}</Text>
            </View>
          );
        })}
      </View>
      <Body style={kit.sub}>{`올린 지 이틀째의 숫자를 ${groupName(post, POSTS)} 릴스 10개와 비교했어요. 세로줄이 평소예요.`}</Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginVertical: space.md },
  pic: { width: 90, height: 120 },
  rank: { flex: 1, gap: space.xs },
  ask: { alignSelf: 'flex-start', marginTop: space.md },
  list: { gap: space.md, marginVertical: space.page },
  line: { flexDirection: 'row', justifyContent: 'space-between' },
  track: { height: 8, marginVertical: space.xs + 2, borderRadius: space.xs, backgroundColor: colors.raised },
  bar: { height: 8, borderRadius: space.xs, backgroundColor: colors.text },
  far: { backgroundColor: colors.accent },
  usual: { position: 'absolute', top: -4, width: 2, height: 16, backgroundColor: colors.sub },
});
