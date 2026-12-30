import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { CalendarDays, Clapperboard, ClipboardPaste, Link, MessageCircle, UserRound, type LucideIcon } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import { Body, kit, Pic, Row, RowIcon } from '../components/kit';
import { MarkedText } from '../components/Marker';
import Press from '../components/Press';
import { Entrance, Rise, Rises } from '../components/Rise';
import type { Cover } from '../data/covers';
import { countWord, isUrgent, type Suggestion } from '../data/suggestions';
import { colors, hitArea, space } from '../theme';

type Props = {
  suggestions: Suggestion[];
  example: boolean;
  // 인스타그램의 자료가 있는지
  connected: boolean;
  // 내 협찬이나 릴스가 있는지. 없으면 처음 해 볼 것을 보여 준다
  started: boolean;
  coverOf: (suggestion: Suggestion) => Cover | undefined;
  onOpen: (suggestion: Suggestion) => void;
  onExample: (on: boolean) => void;
  onNewReel: () => void;
  onTopics: () => void;
  onMy: () => void;
};

const ICONS: Record<Suggestion['open']['kind'], LucideIcon> = {
  edit: Clapperboard,
  shoot: Clapperboard,
  pick: Clapperboard,
  publish: Clapperboard,
  deal: CalendarDays,
  reply: MessageCircle,
  talk: MessageCircle,
  plan: Clapperboard,
  paste: ClipboardPaste,
  connect: Link,
};

export default function HomeScreen(props: Props) {
  const { suggestions, example, connected, started, coverOf, onOpen, onExample, onNewReel, onTopics, onMy } = props;
  const resting = suggestions.length === 0;
  return (
    <Entrance>
      <ScrollView contentContainerStyle={styles.body}>
        <Rises>
          <View style={styles.head}>
            <Pressable onLongPress={() => onExample(!example)}>
              <Assistant mood={resting ? 'sleep' : connected ? 'smile' : 'happy'} />
            </Pressable>
            <MarkedText style={kit.headline} center>
              {resting ? '오늘은 쉬어도 돼요' : connected || started ? `오늘 챙길 일이\n${countWord(suggestions.length)} 가지 있어요` : '이것부터 해 보세요'}
            </MarkedText>
          </View>
          {resting && (
            <>
              <Body style={[kit.sub, styles.center]}>지금 급하게 챙길 일은 없어요.</Body>
              <View style={styles.next}>
                <Row left={<RowIcon icon={Clapperboard} />} title="릴스 만들기" sub="찍어 둔 영상을 고르면 바로 편집해요" onPress={onNewReel} />
                <Row left={<RowIcon icon={MessageCircle} />} title="주제 고르기" sub="다음에 찍을 것을 비서와 정해요" onPress={onTopics} />
              </View>
            </>
          )}
          {suggestions.map((one) => (
            <Press card key={one.id} style={styles.idea} onPress={() => onOpen(one)} accessibilityRole="button">
              <Pic cover={coverOf(one)} mark={one.mark} icon={ICONS[one.open.kind]} style={styles.pic} />
              <View style={styles.fill}>
                {one.due &&
                  (isUrgent(one) ? (
                    <View style={styles.due}>
                      <MarkedText style={kit.strong}>{`*${one.due.text}*`}</MarkedText>
                    </View>
                  ) : (
                    <Body style={kit.sub}>{one.due.text}</Body>
                  ))}
                <Body style={kit.title}>{one.title}</Body>
                <Body style={[kit.sub, styles.why]}>{one.why}</Body>
              </View>
            </Press>
          ))}
        </Rises>
        {!example && !connected && (
          <Rise order={suggestions.length + 1} style={styles.bottom}>
            <Press style={[hitArea, styles.example]} onPress={() => onExample(true)} accessibilityRole="button">
              <Body style={kit.sub}>예시로 둘러보기</Body>
            </Press>
          </Rise>
        )}
        <Pressable style={[hitArea, styles.my]} onPress={onMy} accessibilityRole="button" accessibilityLabel="마이페이지">
          <UserRound size={26} color={colors.text} />
        </Pressable>
      </ScrollView>
    </Entrance>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: space.page, paddingTop: space.sm },
  my: { position: 'absolute', top: space.xs, right: space.sm },
  head: { alignItems: 'center', gap: space.md, marginBottom: space.md },
  center: { textAlign: 'center' },
  next: { marginTop: space.lg },
  idea: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.sm },
  pic: { width: 72, height: 96 },
  due: { alignItems: 'flex-start', marginBottom: space.xs },
  why: { marginTop: space.xs },
  bottom: { marginTop: 'auto' },
  example: { alignSelf: 'center', paddingHorizontal: space.lg },
});
