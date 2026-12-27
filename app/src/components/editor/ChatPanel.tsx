import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import { ArrowUp, X } from 'lucide-react-native';
import type { SharedValue } from 'react-native-reanimated';

import { FOOT, HEAD } from '../../editor/chatWindow';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, outline, size, space } from '../../theme';
import { Mine, Theirs, Waiting } from '../Chat';
import Press from '../Press';

export type ChatLine = {
  key: number;
  from: 'me' | 'ai';
  text: string;
  // 말할 때 고른 컷이나 자막
  target?: string;
  choices?: { text: string; chosen: boolean }[];
};

type Props = {
  lines: ChatLine[];
  // 지금 고른 컷이나 자막
  target: string | null;
  hints: string[];
  busy: boolean;
  draft: string;
  // 캐릭터가 버튼과 말풍선 사이를 옮겨 가는 중인지
  away: boolean;
  // 창 위쪽에서 마지막 말풍선 옆 얼굴까지
  seat: SharedValue<number>;
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onChoose: (key: number, text: string) => void;
  onClearTarget: () => void;
  // 대화와 입력 칸을 모두 보이는 데 필요한 높이
  onNeed: (height: number) => void;
};

type ChipsProps = { items: { text: string; chosen?: boolean }[]; onPress: (text: string) => void };

const Chips = ({ items, onPress }: ChipsProps) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    keyboardShouldPersistTaps="handled"
    style={styles.chips}
    contentContainerStyle={styles.chipRow}
  >
    {items.map(({ text, chosen = false }) => (
      <Press
        key={text}
        style={[styles.chip, chosen && styles.chosen]}
        onPress={() => onPress(text)}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
      >
        <Text style={[styles.chipText, chosen && styles.chosenText]}>{text}</Text>
      </Press>
    ))}
  </ScrollView>
);

export default function ChatPanel({
  lines,
  target,
  hints,
  busy,
  draft,
  away,
  seat,
  onDraft,
  onSend,
  onChoose,
  onClearTarget,
  onNeed,
}: Props) {
  const logRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 채팅을 열 때 이미 있던 말
  const [old] = useState(() => new Set(lines.map(({ key }) => key)));
  // 마지막 말풍선의 자리
  const lastAi = busy ? 'busy' : (lines.findLast(({ from }) => from === 'ai')?.key ?? 'hello');
  const tops = useRef(new Map<number | string, number>());
  const view = useRef({ top: 0, content: 0, frame: 0 });
  const report = () => {
    const { top, content, frame } = view.current;
    seat.set(HEAD + top + (tops.current.get(lastAi) ?? 0) - Math.max(0, content - frame));
  };
  useEffect(report);
  const place = (key: number | string) => (e: LayoutChangeEvent) => {
    tops.current.set(key, e.nativeEvent.layout.y);
    report();
  };
  // 자리의 높이가 정해진 다음에 맨 아래로 민다
  const toEnd = () => requestAnimationFrame(() => logRef.current?.scrollToEnd({ animated: false }));
  const canSend = !busy && draft.trim() !== '';
  const send = () => {
    if (canSend) onSend(draft.trim());
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={logRef}
        style={styles.fill}
        contentContainerStyle={styles.log}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_, height) => {
          view.current.content = height;
          report();
          toEnd();
        }}
        onLayout={(e) => {
          view.current.frame = e.nativeEvent.layout.height;
          report();
          toEnd();
        }}
        accessibilityLiveRegion="polite"
      >
        <View
          style={styles.lines}
          onLayout={(e) => {
            const { y, height } = e.nativeEvent.layout;
            view.current.top = y;
            report();
            onNeed(HEAD + height + FOOT);
          }}
        >
          {lines.map((line) =>
            line.from === 'me' ? (
              <Mine key={line.key} text={line.text} target={line.target} fresh={!old.has(line.key)} />
            ) : (
              <View key={line.key} onLayout={place(line.key)}>
                <Theirs text={line.text} fresh={!old.has(line.key)} away={away && line.key === lastAi} />
                {line.choices && <Chips items={line.choices} onPress={(text) => onChoose(line.key, text)} />}
              </View>
            ),
          )}
          {busy && (
            <View onLayout={place('busy')}>
              <Waiting away={away} />
            </View>
          )}
          {lines.length === 0 && !busy && (
            <View onLayout={place('hello')}>
              <Theirs text={target ? `${target}, 어떻게 바꿀까요?` : '무엇을 바꿀까요?'} away={away} />
              <Chips items={hints.map((text) => ({ text }))} onPress={(text) => !busy && onSend(text)} />
            </View>
          )}
        </View>
      </ScrollView>
      <View style={styles.ask}>
        {target && (
          <Pressable
            style={styles.target}
            onPress={onClearTarget}
            accessibilityRole="button"
            accessibilityLabel={`${target} 빼기`}
          >
            <Text style={styles.targetText}>{target}</Text>
            <X size={16} color={colors.text} />
          </Pressable>
        )}
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={onDraft}
          onSubmitEditing={send}
          submitBehavior="submit"
          returnKeyType="send"
          maxLength={300}
          placeholder="메시지"
          placeholderTextColor={colors.sub}
          accessibilityLabel="채팅으로 편집하기"
        />
        <Pressable
          style={[hitArea, !canSend && styles.dim]}
          onPress={send}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel="보내기"
          accessibilityState={{ disabled: !canSend }}
        >
          <ArrowUp size={22} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  log: { flexGrow: 1, justifyContent: 'flex-end' },
  lines: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  // 후보는 화면 끝까지 밀린다
  chips: { marginTop: space.sm, marginHorizontal: -space.lg },
  chipRow: { gap: space.sm, paddingHorizontal: space.lg },
  chip: { minHeight: size.hit, justifyContent: 'center', paddingHorizontal: space.lg, ...hand.small, backgroundColor: colors.raised },
  chosen: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  chosenText: { color: colors.bg },
  dim: { opacity: disabledOpacity },
  ask: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.cta,
    marginTop: space.sm,
    marginHorizontal: space.lg,
    marginBottom: space.lg,
    paddingHorizontal: space.xs,
    ...outline,
    ...hand.button,
  },
  target: { minHeight: size.hit, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm },
  targetText: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.body },
  input: {
    flex: 1,
    minHeight: size.hit,
    paddingHorizontal: space.sm,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
  },
});
