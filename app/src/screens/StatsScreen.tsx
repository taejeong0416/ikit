import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Link } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen, Section, type Pull } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { PartFailed, Stale } from '../components/NotReady';
import Press from '../components/Press';
import { CAN_CONNECT, failureNotice, type Channel } from '../data/channel';
import {
  afterText,
  bestHours,
  canCompare,
  countText,
  hourText,
  noteOf,
  numbersOf,
  partOf,
  ratioText,
  summaryOf,
  tagOf,
  tagText,
  withGa,
  type Summary,
  type Tag,
} from '../data/insights';
import { colors, fonts, fontSize, hand, space } from '../theme';

type Props = {
  // 연결하지 않았으면 null이다
  channel: Channel | null;
  // 본보기로 삼을 릴스가 있으면 id를 넘긴다
  onPlan: (reelId?: string) => void;
  onOpen: (id: string) => void;
  // 릴스를 새로 만든다. 연결하지 않아도 할 수 있다
  onMake: () => void;
  onConnect: () => void;
  onRetry: () => void;
  pull: Pull;
  onExample: () => void;
};

type Top = { headline: string; reason: ReactNode; button?: { label: string; onPress: () => void } };

// 맨 위에 적는 말과 그다음에 할 일
function topOf(summary: Summary, empty: boolean, { onPlan, onOpen, onMake }: Pick<Props, 'onPlan' | 'onOpen' | 'onMake'>): Top {
  const make = { label: '릴스 만들기', onPress: onMake };
  if (summary.kind === 'resultFirst') {
    return {
      headline: '결과를 먼저 보여 준\n릴스가 잘됐어요',
      reason: (
        <MarkedText style={kit.text}>{`그렇게 시작한 릴스 ${summary.count}개는\n저장이 평소의 *${ratioText(summary.ratio)}*였어요`}</MarkedText>
      ),
      button: { label: '이 방식으로 다음 릴스 기획하기', onPress: () => onPlan() },
    };
  }
  if (summary.kind === 'standout') {
    const { post, tag } = summary;
    return {
      headline: standoutText(tag),
      reason: <Body>{post.name}</Body>,
      button:
        tag.ratio > 1
          ? { label: '이 릴스처럼 다음 릴스 기획하기', onPress: () => onPlan(post.id) }
          : { label: '이 릴스 살펴보기', onPress: () => onOpen(post.id) },
    };
  }
  if (summary.kind === 'usual') {
    return {
      headline: '요즘 릴스는\n평소와 비슷해요',
      reason: <Body>저장, 공유, 조회가 크게 달라진 릴스가 없어요.</Body>,
      button: { label: '다음 릴스 기획하기', onPress: () => onPlan() },
    };
  }
  if (summary.kind === 'rested') {
    return { headline: '요즘 올린\n릴스가 없어요', reason: <Body>최근 90일에 올린 릴스가 있으면 다음에 찍을 것을 골라 줄게요.</Body>, button: make };
  }
  const { wait } = summary;
  const headline =
    empty
      ? '아직 올린\n릴스가 없어요'
      : 'days' in wait
        ? `${afterText(wait.days)} 평소와\n비교해 줄게요`
        : wait.more > 0
          ? `릴스를 *${wait.more}개* 더\n올리면 비교해요`
          : '아직 비교할\n숫자가 모자라요';
  const why = empty
    ? '네 개를 올리면 평소와 비교해 줄게요.'
    : 'days' in wait
      ? '비교할 릴스의 숫자가 아직 늘고 있어요.'
      : wait.more > 0
        ? '숫자가 모이는 데 며칠 걸려요. 그때까지는 숫자만 보여 줄게요.'
        : '지금은 숫자만 보여 줄게요.';
  return { headline, reason: <Body>{why}</Body>, button: 'more' in wait ? make : undefined };
}

function standoutText({ metric, ratio }: Tag) {
  if (ratio === 0) return `${withGa(metric)} 아직\n*없는* 릴스가 있어요`;
  const { of, under } = partOf(ratio);
  return `${withGa(metric)} 평소의\n${ratio > 1 ? `*${ratioText(ratio)}*인` : under ? `*${of}보다 적은*` : `*${of}*인`} 릴스가 있어요`;
}

export default function StatsScreen({ channel, onPlan, onOpen, onMake, onConnect, onRetry, pull, onExample }: Props) {
  if (!channel) {
    return (
      <Screen name="분석" headline={CAN_CONNECT ? '인스타그램을\n연결해 주세요' : '인스타그램 연결을\n준비하고 있어요'}>
        <View style={styles.box}>
          <Link size={24} color={colors.text} />
          {CAN_CONNECT && <Button label="인스타그램 연결하기" onPress={onConnect} />}
          <Text style={kit.sub}>연결하면 평소와 무엇이 달랐는지 알려 줘요</Text>
        </View>
        {!CAN_CONNECT && (
          <View style={styles.make}>
            <Button label="릴스 만들기" onPress={onMake} />
          </View>
        )}
        <Button label="예시로 둘러보기" kind="secondary" onPress={onExample} />
      </Screen>
    );
  }
  const { posts, covers, status } = channel;
  const { insights } = status;
  // 숫자를 한 번도 받지 못했으면 기다리라고 하지 않고 이유를 적는다
  const failed = insights.at === null && posts.length > 0 ? insights.failed : null;
  const summary = summaryOf(posts);
  const { headline, reason, button } = failed
    ? { headline: failureNotice(failed, 'insights').title, reason: <PartFailed reason={failed} part="insights" onConnect={onConnect} onRetry={onRetry} />, button: undefined }
    : topOf(summary, posts.length === 0, { onPlan, onOpen, onMake });
  const comparing = posts.some((one) => canCompare(one, posts));
  const fresh = { at: insights.at, loading: status.posts.loading || insights.loading, failed: status.posts.failed ?? insights.failed };
  return (
    <Screen name="분석" headline={headline} pull={pull}>
      <Stale status={fresh} what="숫자예요" onConnect={onConnect} onRetry={onRetry} />
      <View style={styles.reason}>{reason}</View>
      {button && <Button {...button} />}

      {posts.length > 0 && (
        <>
          <Section>내 릴스</Section>
          {!failed && <Body style={kit.sub}>{comparing ? '평소와 많이 다른 릴스에만 표시했어요' : '조회 수만 표시했어요. 누르면 다른 숫자도 볼 수 있어요'}</Body>}
          <View style={styles.feed}>
            {posts.map((one) => {
              const tag = tagOf(one, posts);
              const { views } = numbersOf(one, posts);
              return (
                <Press
                  card
                  key={one.id}
                  style={styles.cell}
                  onPress={() => onOpen(one.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${one.name}, ${noteOf(one, posts)}`}
                >
                  <Pic cover={covers[one.id]} style={styles.photo} />
                  {tag && <Text style={[styles.tag, tag.ratio > 1 ? styles.good : styles.low]}>{tagText(tag)}</Text>}
                  {!comparing && views !== undefined && (
                    <Text style={[styles.tag, styles.low]}>{`조회 ${countText(views * 10000)}`}</Text>
                  )}
                </Press>
              );
            })}
            {/* 마지막 줄의 칸이 넓어지지 않게 빈칸을 채운다 */}
            {Array.from({ length: (3 - (posts.length % 3)) % 3 }, (_, i) => (
              <View key={i} style={styles.blank} />
            ))}
          </View>
        </>
      )}

      <Section>팬이 많이 접속하는 시간</Section>
      {onlinePart(channel, { onConnect, onRetry })}
    </Screen>
  );
}

// 덩어리마다 나타나게 Screen 안에 바로 편다
function onlinePart({ online, myHour, profile, status }: Channel, actions: Pick<Props, 'onConnect' | 'onRetry'>) {
  if (!online) {
    const { at, failed } = status.online;
    const followers = profile?.followers;
    // 팔로워가 모자라면 인스타그램이 오류를 주기도 한다
    const few = followers !== undefined && followers < 100;
    if (failed && !few) return <PartFailed reason={failed} part="online" {...actions} />;
    if (at === null && !few) return <Body>접속 시간을 불러오고 있어요.</Body>;
    return (
      <Body>
        {few
          ? `팔로워가 100명이 되면 볼 수 있어요. 지금은 ${followers}명이에요.`
          : '인스타그램이 아직 접속 시간을 주지 않았어요.'}
      </Body>
    );
  }
  const { peak, post } = bestHours(online);
  return (
    <>
      <Body style={styles.peak}>{`${hourText(peak)}에 가장 많아요`}</Body>
      <View style={styles.hours} accessible accessibilityLabel={`${hourText(peak)}에 가장 많이 접속해요${myHour === null ? '' : `. 보통 ${hourText(myHour)}에 올려요`}`}>
        {online.map((value, hour) => (
          <View key={hour} style={styles.hour}>
            <View style={[styles.heat, { opacity: Math.max(0.06, value / 100) }]} />
            {hour === myHour && <View style={styles.mine} />}
          </View>
        ))}
      </View>
      <View style={styles.axis}>
        {['0시', '6시', '12시', '18시', '24시'].map((text) => (
          <Text key={text} style={kit.sub}>
            {text}
          </Text>
        ))}
      </View>
      <Body>{`${myHour === null ? '' : `보통 ${hourText(myHour)}에 올리고 있어요. `}팬이 모이기 전인 ${hourText(post)}쯤 올려 보세요.`}</Body>
    </>
  );
}

const styles = StyleSheet.create({
  make: { marginBottom: space.md },
  reason: { marginTop: space.sm, marginBottom: space.lg },
  feed: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, marginTop: space.sm, marginHorizontal: -space.page },
  cell: {
    flexBasis: '32%',
    flexGrow: 1,
    aspectRatio: 0.8,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: space.sm,
  },
  blank: { flexBasis: '32%', flexGrow: 1 },
  photo: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  tag: {
    overflow: 'hidden',
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    ...hand.small,
    color: colors.onAccent,
    fontFamily: fonts.semibold,
    fontSize: fontSize.small,
  },
  good: { backgroundColor: colors.accent },
  low: { backgroundColor: colors.text },
  peak: { marginBottom: space.md, fontFamily: fonts.bold, fontSize: fontSize.title, lineHeight: 28 },
  hours: { flexDirection: 'row', gap: 2 },
  hour: { flex: 1, height: 50 },
  heat: { height: 40, borderRadius: space.xs, backgroundColor: colors.accent },
  mine: { alignSelf: 'center', width: 3, height: 8, marginTop: 2, backgroundColor: colors.text },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: space.md },
  box: {
    alignItems: 'center',
    gap: space.lg,
    marginVertical: space.md,
    paddingVertical: space.xl,
    ...hand.card,
    backgroundColor: colors.surface,
  },
});
