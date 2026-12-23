import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Clapperboard, ClipboardPaste, Link, MessageCircle, type LucideIcon } from 'lucide-react-native';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { Body, kit, Pic } from '../components/kit';
import { MarkedText } from '../components/Marker';
import type { Cover } from '../data/covers';
import { countWord, mostUrgent, type Suggestion } from '../data/suggestions';
import { hitArea, space } from '../theme';

type Props = {
  suggestions: Suggestion[];
  example: boolean;
  coverOf: (suggestion: Suggestion) => Cover | undefined;
  onOpen: (suggestion: Suggestion) => void;
  onExample: (on: boolean) => void;
  onNewReel: () => void;
  onTopics: () => void;
};

const ICONS: Record<Suggestion['open']['kind'], LucideIcon> = {
  edit: Clapperboard,
  shoot: Clapperboard,
  pick: Clapperboard,
  reply: MessageCircle,
  talk: MessageCircle,
  plan: Clapperboard,
  paste: ClipboardPaste,
  connect: Link,
};

export default function HomeScreen(props: Props) {
  const { suggestions, example, coverOf, onOpen, onExample, onNewReel, onTopics } = props;
  const urgent = mostUrgent(suggestions);
  const resting = suggestions.length === 0;
  return (
    <ScrollView contentContainerStyle={styles.body}>
      <View style={styles.head}>
        <Pressable onLongPress={() => onExample(!example)}>
          <Assistant mood={resting ? 'sleep' : example ? 'smile' : 'happy'} />
        </Pressable>
        <MarkedText style={kit.headline} center>
          {resting ? '오늘은 쉬어도 돼요' : example ? `오늘 챙길 일이\n${countWord(suggestions.length)} 가지 있어요` : '이것부터 해 보세요'}
        </MarkedText>
      </View>
      {resting && (
        <>
          <Body style={[kit.sub, styles.center]}>급한 협찬도, 올릴 릴스도 없어요.</Body>
          <View style={styles.next}>
            <Button label="릴스 만들기" kind="secondary" onPress={onNewReel} />
            <Button label="주제 고르기" kind="secondary" onPress={onTopics} />
          </View>
        </>
      )}
      {suggestions.map((one) => (
        <Pressable
          key={one.id}
          style={({ pressed }) => [styles.idea, pressed && styles.pressed]}
          onPress={() => onOpen(one)}
          accessibilityRole="button"
        >
          <Pic cover={coverOf(one)} mark={one.mark} icon={ICONS[one.open.kind]} style={styles.pic} />
          <View style={styles.fill}>
            {one.due &&
              (one === urgent ? (
                <View style={styles.due}>
                  <MarkedText style={kit.strong}>{`*${one.due.text}*`}</MarkedText>
                </View>
              ) : (
                <Body style={kit.sub}>{one.due.text}</Body>
              ))}
            <Body style={kit.title}>{one.title}</Body>
            <Body style={[kit.sub, styles.why]}>{one.why}</Body>
          </View>
        </Pressable>
      ))}
      {!example && (
        <Pressable
          style={({ pressed }) => [hitArea, styles.example, pressed && styles.pressed]}
          onPress={() => onExample(true)}
          accessibilityRole="button"
        >
          <Body style={kit.sub}>예시로 둘러보기</Body>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: space.page, paddingTop: space.sm },
  head: { alignItems: 'center', gap: space.md, marginBottom: space.md },
  center: { textAlign: 'center' },
  next: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.xl },
  idea: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.sm },
  pic: { width: 72, height: 96 },
  due: { alignItems: 'flex-start', marginBottom: space.xs },
  why: { marginTop: space.xs },
  pressed: { opacity: 0.6 },
  example: { alignSelf: 'center', marginTop: 'auto', paddingHorizontal: space.lg },
});
