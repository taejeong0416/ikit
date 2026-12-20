import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import Button from '../components/Button';
import { Body, Row, Section, TabScreen } from '../components/kit';
import { todayTasks, type Task } from '../data/example';
import type { Replies } from '../data/useReplies';
import { formatDay } from '../editor/timeline';
import { colors, fonts, fontSize, space } from '../theme';

type Props = {
  replies: Replies;
  // 완성본까지 만든 협찬
  finished: string[];
  hasReel: (dealId: string) => boolean;
  onOpenDeal: (dealId: string) => void;
  onEditDeal: (dealId: string) => void;
  onOpenTalk: () => void;
  onNewReel: () => void;
};

const WEEKDAYS = '일월화수목금토';

export default function TodayScreen(props: Props) {
  const { replies, finished, hasReel, onOpenDeal, onEditDeal, onOpenTalk, onNewReel } = props;
  const now = new Date();
  const tasks = todayTasks((id) => replies.isSent(id) || finished.includes(id));
  const [first, ...rest] = tasks;

  const open = ({ kind, dealId }: Task) => {
    if (kind === 'praise') onOpenTalk();
    else if (kind === 'reel') onEditDeal(dealId!);
    else onOpenDeal(dealId!);
  };
  const resume = first?.kind === 'reel' && hasReel(first.dealId!);

  return (
    <TabScreen
      name={`${formatDay(now)} ${WEEKDAYS[now.getDay()]}요일`}
      headline={first ? `오늘은 ${tasks.length}개만\n하면 돼요` : '오늘 할 일을\n다 끝냈어요'}
      example
    >
      {/* 하나를 끝내면 다음 일이 올라온다 */}
      <Animated.View key={first?.id ?? 'done'} entering={FadeInDown.duration(260)} style={styles.hero}>
        {first && <Text style={styles.due}>{first.due}</Text>}
        <Text style={styles.title}>{first ? first.headline : '다음 릴스를\n미리 만들어 볼까요?'}</Text>
        <Body style={styles.note}>
          {!first ? '찍어 둔 영상만 있으면 돼요.' : resume ? '편집하던 내용이 그대로 있어요.' : first.note}
        </Body>
        <View style={styles.action}>
          <Button
            label={!first ? '새 릴스 만들기' : resume ? '이어서 편집하기' : first.button}
            kind="white"
            onPress={() => (first ? open(first) : onNewReel())}
          />
        </View>
      </Animated.View>

      {rest.length > 0 && <Section>그다음 할 일</Section>}
      {rest.map((task) => (
        <Row key={task.id} mark={task.mark} title={task.title} sub={task.due} onPress={() => open(task)} />
      ))}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  hero: { marginTop: space.page, padding: space.page, borderRadius: space.xl, backgroundColor: colors.accent },
  due: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.small, lineHeight: 19 },
  title: {
    marginTop: space.sm,
    color: colors.onAccent,
    fontFamily: fonts.heading,
    fontSize: fontSize.hero,
    lineHeight: 33,
  },
  note: { marginTop: space.sm, color: colors.onAccent },
  action: { marginTop: space.page },
});
