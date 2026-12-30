import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen } from '../components/kit';
import { MarkedText } from '../components/Marker';
import type { Cover } from '../data/covers';
import { canRemake } from '../data/dialogs';
import { dayFrom } from '../data/example';
import { basisOf, compare, countText, groupName, groupOf, METRIC_NAMES, noteOf, rankOf, readPost, tagOf, withGa, type Metric, type Posted } from '../data/insights';
import { colors, space } from '../theme';

const withUnit = (metric: Metric, value: number) =>
  metric === 'views' ? countText(value * 10000) : `${Math.round(value)}${metric === 'kept' ? '%' : metric === 'watch' ? '초' : ''}`;

// 화면 아래에 적는 숫자의 기준
function basisText(post: Posted, posts: Posted[]) {
  const day2 = basisOf(post) === 'day2';
  const { length } = groupOf(post, posts);
  if (length === 0) return day2 ? '올린 지 이틀째의 숫자예요.' : '지금까지의 숫자예요.';
  const group = `${groupName(post, posts)} 릴스 ${length}개`;
  return `${day2 ? `올린 지 이틀째의 숫자를 ${group}와` : `지금까지의 숫자를 올린 지 7일이 지난 ${group}와`} 비교했어요. 세로줄이 평소예요.`;
}

type Props = { post: Posted; posts: Posted[]; cover?: Cover; onPlan: () => void; onAsk: () => void; onBack: () => void };

export default function ReelStatsScreen({ post, posts, cover, onPlan, onAsk, onBack }: Props) {
  const group = groupOf(post, posts);
  const rows = compare(post, posts);
  const tag = tagOf(post, posts);
  const rank = tag && `${withGa(tag.metric)} ${groupName(post, posts)} ${group.length}개 중 *${rankOf(post, tag.metric, posts)}위*`;
  return (
    <Screen
      onBack={onBack}
      headline={post.name}
      footer={<Button label={canRemake(post.id, posts) ? '첫 장면 바꿔 다시 만들기' : '비서와 비슷한 릴스 기획하기'} onPress={onPlan} />}
    >
      <View style={styles.head}>
        <Pic cover={cover} style={styles.pic} />
        <View style={styles.rank}>
          <Text style={kit.sub}>{`${dayFrom(-post.ago)}에 올림`}</Text>
          <MarkedText style={kit.title}>{rank ?? noteOf(post, posts)}</MarkedText>
        </View>
      </View>
      <Body>{readPost(post, posts).text}</Body>
      {group.length > 0 && (
        <View style={styles.ask}>
          <Button label="왜 그런지 물어보기" kind="secondary" small onPress={onAsk} />
        </View>
      )}
      <View style={styles.list}>
        {rows.map(({ metric, value, usual, farthest }) => {
          // 큰 쪽이 막대의 85%까지 찬다
          const full = metric === 'kept' ? 100 : Math.max(value, usual ?? 0, 1) / 0.85;
          return (
            <View
              key={metric}
              accessible
              accessibilityLabel={`${METRIC_NAMES[metric]} ${withUnit(metric, value)}${usual === null ? '' : `, 평소 ${withUnit(metric, usual)}`}`}
            >
              <View style={styles.line}>
                <Text style={kit.strong}>{METRIC_NAMES[metric]}</Text>
                <Text style={kit.strong}>{withUnit(metric, value)}</Text>
              </View>
              {usual !== null && (
                <>
                  <View style={styles.track}>
                    <View style={[styles.bar, farthest && styles.far, { width: `${(value / full) * 100}%` }]} />
                    <View style={[styles.usual, { left: `${(usual / full) * 100}%` }]} />
                  </View>
                  <Text style={kit.sub}>{`평소 ${withUnit(metric, usual)}`}</Text>
                </>
              )}
            </View>
          );
        })}
      </View>
      <Body style={kit.sub}>{rows.length > 0 ? basisText(post, posts) : '인스타그램에서 숫자가 아직 오지 않았어요. 늦으면 이틀쯤 걸려요.'}</Body>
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
