import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import Button from '../components/Button';
import { Body, kit, TabScreen } from '../components/kit';
import { HandTag, Ring } from '../components/Marker';
import { DEALS, todayTasks, type Task } from '../data/example';
import type { Replies } from '../data/useReplies';
import { formatDay } from '../editor/timeline';
import { colors, fonts, fontSize, hand, size, space } from '../theme';

type Props = {
  replies: Replies;
  // 완성본까지 만든 협찬
  finished: string[];
  // 편집을 시작한 릴스의 커버
  coverOf: (dealId: string) => string | undefined;
  onOpenDeal: (dealId: string) => void;
  onEditDeal: (dealId: string) => void;
  onOpenTalk: () => void;
  onNewReel: () => void;
};

const WEEKDAYS = '일월화수목금토';

// 오늘부터 7일. 올릴 것이 있는 날은 그 협찬을 보인다
function Week({ now, coverOf, onOpenDeal }: { now: Date } & Pick<Props, 'coverOf' | 'onOpenDeal'>) {
  return (
    <View style={styles.week}>
      {Array.from({ length: 7 }, (_, offset) => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const post = DEALS.find((deal) => deal.postIn === offset);
        const cover = post && coverOf(post.id);
        return (
          <Pressable
            key={offset}
            style={styles.day}
            onPress={() => onOpenDeal(post!.id)}
            disabled={!post}
            accessibilityRole={post ? 'button' : 'text'}
            accessibilityLabel={`${formatDay(date)}${post ? `, ${post.brand} 게시` : ''}`}
          >
            <Text style={[kit.sub, offset === 0 && styles.today]}>{WEEKDAYS[date.getDay()]}</Text>
            <View style={[styles.date, post && styles.post]}>
              {offset === 0 && <Ring />}
              {cover ? (
                <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMethod="resize" />
              ) : (
                <Text style={[kit.strong, !post && offset > 0 && styles.plain]}>{post ? post.brand[0] : date.getDate()}</Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function SmallCard({ task, onPress }: { task: Task; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [kit.card, styles.small, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Body style={styles.strong}>{task.title}</Body>
      <Text style={kit.sub}>{task.due}</Text>
    </Pressable>
  );
}

function ReelCard({ task, cover, onPress }: { task: Task; cover: string | undefined; onPress: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.reel, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}, ${task.due}`}
    >
      {cover && <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} resizeMethod="resize" />}
      <View style={styles.tag}>
        <HandTag>{task.due}</HandTag>
      </View>
      <View style={[styles.foot, cover !== undefined && styles.shade]}>
        <Text style={[kit.strong, cover !== undefined && styles.onVideo]}>{task.title}</Text>
      </View>
    </Pressable>
  );
}

export default function TodayScreen(props: Props) {
  const { replies, finished, coverOf, onOpenDeal, onEditDeal, onOpenTalk, onNewReel } = props;
  const now = new Date();
  const tasks = todayTasks((id) => replies.isSent(id) || finished.includes(id));
  const [first, ...rest] = tasks;
  const reel = rest.find((task) => task.kind === 'reel');
  const others = rest.filter((task) => task !== reel);

  const open = ({ kind, dealId }: Task) => {
    if (kind === 'praise') onOpenTalk();
    else if (kind === 'reel') onEditDeal(dealId!);
    else onOpenDeal(dealId!);
  };
  const resume = first?.kind === 'reel' && coverOf(first.dealId!) !== undefined;

  return (
    <TabScreen
      name={`${formatDay(now)} ${WEEKDAYS[now.getDay()]}요일`}
      headline={first ? `오늘은 *${tasks.length}개만*\n하면 돼요` : '오늘 할 일을\n*다* 끝냈어요'}
      example
    >
      <Week now={now} coverOf={coverOf} onOpenDeal={onOpenDeal} />

      {/* 하나를 끝내면 다음 일이 올라온다 */}
      <Animated.View key={first?.id ?? 'done'} entering={FadeInDown.duration(260)} style={[kit.card, styles.hero]}>
        {first && <Text style={kit.sub}>{first.due}</Text>}
        <Text style={styles.title}>{first ? first.headline : '다음 릴스를\n미리 만들어 볼까요?'}</Text>
        <Body style={styles.note}>
          {!first ? '찍어 둔 영상만 있으면 돼요.' : resume ? '편집하던 내용이 그대로 있어요.' : first.note}
        </Body>
        <View style={styles.action}>
          <Button
            label={!first ? '새 릴스 만들기' : resume ? '이어서 편집하기' : first.button}
            onPress={() => (first ? open(first) : onNewReel())}
          />
        </View>
      </Animated.View>

      {rest.length > 0 && (
        <View style={styles.rest}>
          {reel && <ReelCard task={reel} cover={coverOf(reel.dealId!)} onPress={() => open(reel)} />}
          <View style={[styles.others, !reel && styles.row]}>
            {others.map((task) => (
              <SmallCard key={task.id} task={task} onPress={() => open(task)} />
            ))}
          </View>
        </View>
      )}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', marginTop: space.lg },
  day: { flex: 1, alignItems: 'center', gap: space.xs },
  today: { color: colors.text, fontFamily: fonts.semibold },
  date: { width: 40, height: 52, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  post: { ...hand.small, backgroundColor: colors.high },
  plain: { color: colors.sub, fontFamily: fonts.regular },
  pressed: { opacity: 0.6 },
  hero: { marginTop: space.lg, padding: space.page },
  title: {
    marginTop: space.xs,
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: fontSize.hero,
    lineHeight: 33,
  },
  note: { marginTop: space.sm },
  action: { marginTop: space.lg },
  rest: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  others: { flex: 1, gap: space.sm },
  row: { flexDirection: 'row' },
  small: { flex: 1, minHeight: 2 * size.hit, padding: space.lg, gap: space.xs },
  strong: { fontFamily: fonts.semibold, lineHeight: 21 },
  reel: {
    flex: 1,
    minHeight: 200,
    justifyContent: 'space-between',
    overflow: 'hidden',
    ...hand.card,
    backgroundColor: colors.high,
  },
  tag: { padding: space.md },
  foot: { padding: space.lg },
  shade: { backgroundColor: colors.overlay },
  onVideo: { color: colors.onVideo },
});
