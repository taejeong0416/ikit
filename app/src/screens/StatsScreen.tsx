import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Screen, Section } from '../components/kit';
import { MarkedText } from '../components/Marker';
import { COVERS } from '../data/covers';
import { MY_HOUR, ONLINE, POSTS } from '../data/example';
import { bestHours, hourText, ratioText, resultFirstLift, tagNote, tagOf, tagText } from '../data/insights';
import { colors, fonts, fontSize, hand, space } from '../theme';

type Props = {
  example: boolean;
  onPlan: () => void;
  onOpen: (id: string) => void;
  onConnect: () => void;
  onExample: () => void;
};

export default function StatsScreen({ example, onPlan, onOpen, onConnect, onExample }: Props) {
  if (!example) {
    return (
      <Screen name="분석" headline={'인스타그램을\n연결해 주세요'}>
        <View style={styles.box}>
          <Link size={24} color={colors.text} />
          <Button label="인스타그램 연결하기" onPress={onConnect} />
          <Text style={kit.sub}>연결하면 평소와 무엇이 달랐는지 알려 줘요</Text>
        </View>
        <Button label="예시로 둘러보기" kind="secondary" onPress={onExample} />
      </Screen>
    );
  }
  const { count, ratio } = resultFirstLift(POSTS);
  const { peak, post } = bestHours(ONLINE);
  return (
    <Screen name="분석" headline={'결과를 먼저 보여 준\n릴스가 잘됐어요'}>
      <View style={styles.reason}>
        <MarkedText style={kit.text}>{`그렇게 시작한 릴스 ${count}개는\n저장이 평소의 *${ratioText(ratio)}*였어요`}</MarkedText>
      </View>
      <Button label="이 방식으로 다음 릴스 기획하기" onPress={onPlan} />

      <Section>내 릴스</Section>
      <Body style={kit.sub}>평소와 많이 다른 릴스에만 표시했어요</Body>
      <View style={styles.feed}>
        {POSTS.map((one) => {
          const tag = tagOf(one, POSTS);
          return (
            <Pressable
              key={one.id}
              style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
              onPress={() => onOpen(one.id)}
              accessibilityRole="button"
              accessibilityLabel={`${one.name}, ${tagNote(tag)}`}
            >
              <Pic cover={COVERS[one.id]} style={styles.photo} />
              {tag && <Text style={[styles.tag, tag.ratio > 1 ? styles.good : styles.low]}>{tagText(tag)}</Text>}
            </Pressable>
          );
        })}
      </View>

      <Section>팬이 많이 접속하는 시간</Section>
      <Body style={styles.peak}>{`${hourText(peak)}에 가장 많아요`}</Body>
      <View
        style={styles.hours}
        accessible
        accessibilityLabel={`${hourText(peak)}에 가장 많이 접속해요. 보통 ${hourText(MY_HOUR)}에 올려요`}
      >
        {ONLINE.map((value, hour) => (
          <View key={hour} style={styles.hour}>
            <View style={[styles.heat, { opacity: Math.max(0.06, value / 100) }]} />
            {hour === MY_HOUR && <View style={styles.mine} />}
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
      <Body>{`보통 ${hourText(MY_HOUR)}에 올리고 있어요. 팬이 모이기 전인 ${hourText(post)}쯤 올려 보세요.`}</Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  pressed: { opacity: 0.6 },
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
