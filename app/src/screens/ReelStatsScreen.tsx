import { StyleSheet, Text, View } from 'react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen } from '../components/kit';
import { MarkedText } from '../components/Marker';
import type { Cover } from '../data/covers';
import { failureNotice, staleText, type Failure, type Status } from '../data/channel';
import { canRemake } from '../data/dialogs';
import { formatDay } from '../editor/timeline';
import { compare, countText, groupName, groupOf, METRIC_NAMES, noteOf, rankOf, readPost, shownBasis, tagOf, withGa, type Metric, type Posted } from '../data/insights';
import { colors, space } from '../theme';

const isCount = (metric: Metric) => metric === 'views' || metric === 'saves' || metric === 'shares';
const withUnit = (metric: Metric, value: number) =>
  metric === 'views' ? countText(value * 10000) : `${Math.round(value)}${metric === 'kept' ? '%' : metric === 'watch' ? '초' : ''}`;

// 화면 아래에 적는 숫자의 기준
function basisText(post: Posted, posts: Posted[]) {
  const day2 = shownBasis(post, posts) === 'day2';
  const { length } = groupOf(post, posts);
  if (length === 0) return day2 ? '올린 지 이틀째의 숫자예요.' : '지금까지의 숫자예요.';
  const group = `${groupName(post, posts)} 릴스 ${length}개`;
  return `${day2 ? `올린 지 이틀째의 숫자를 ${group}와` : `지금까지의 숫자를 올린 지 7일이 지난 ${group}와`} 비교했어요. 세로줄이 평소예요.`;
}

// 숫자가 하나도 없는 이유. 새 릴스의 숫자는 이틀까지 늦게 온다
function missingText({ ago }: Posted, failed: Failure | null) {
  if (failed) return failureNotice(failed, 'insights').body;
  return ago <= 2 ? '인스타그램에서 숫자가 아직 오지 않았어요. 늦으면 이틀쯤 걸려요.' : '인스타그램이 이 릴스의 숫자를 주지 않았어요.';
}

type Props = { post: Posted; posts: Posted[]; status: Status; cover?: Cover; onPlan: () => void; onAsk: () => void; onBack: () => void };

export default function ReelStatsScreen({ post, posts, status, cover, onPlan, onAsk, onBack }: Props) {
  const group = groupOf(post, posts);
  const rows = compare(post, posts);
  const tag = tagOf(post, posts);
  const rank = tag && tag.ratio > 0 && `${withGa(tag.metric)} ${groupName(post, posts)} ${group.length}개 중 *${rankOf(post, tag.metric, posts)}위*`;
  return (
    <Screen
      onBack={onBack}
      headline={post.name}
      footer={<Button label={canRemake(post.id, posts) ? '첫 장면 바꿔 다시 만들기' : '비서와 비슷한 릴스 기획하기'} onPress={onPlan} />}
    >
      <View style={styles.head}>
        <Pic cover={cover} style={styles.pic} />
        <View style={styles.rank}>
          <Text style={kit.sub}>{`${formatDay(new Date(post.at))}에 올림`}</Text>
          <MarkedText style={kit.title}>{rank || noteOf(post, posts)}</MarkedText>
        </View>
      </View>
      {rows.length > 0 && <Body>{readPost(post, posts).text}</Body>}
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
                <Text style={kit.strong}>{value === 0 && isCount(metric) ? '아직 없어요' : withUnit(metric, value)}</Text>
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
      <Body style={kit.sub}>{rows.length > 0 ? [basisText(post, posts), staleText(status, '숫자예요')].filter(Boolean).join(' ') : missingText(post, status.failed)}</Body>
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
