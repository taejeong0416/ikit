import { useEffect, useRef, type ComponentRef } from 'react';
import { ActivityIndicator, PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, X } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, outline, size, space } from '../../theme';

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
  onDraft: (text: string) => void;
  onSend: (text: string) => void;
  onChoose: (key: number, text: string) => void;
  onClearTarget: () => void;
  // 대화와 입력 칸을 모두 보이는 데 필요한 높이
  onNeed: (height: number) => void;
  onGrab: () => void;
  onDrag: (dy: number) => void;
  onGrow: (focus: 'talk' | 'video') => void;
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
      <Pressable
        key={text}
        style={({ pressed }) => [styles.chip, chosen && styles.chosen, pressed && styles.dim]}
        onPress={() => onPress(text)}
        accessibilityRole="button"
        accessibilityState={{ selected: chosen }}
      >
        <Text style={[styles.chipText, chosen && styles.chosenText]}>{text}</Text>
      </Pressable>
    ))}
  </ScrollView>
);

export default function ChatPanel(props: Props) {
  const { lines, target, hints, busy, draft, onDraft, onSend, onChoose, onClearTarget, onNeed } = props;
  const logRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onGrab(),
      onPanResponderMove: (_, { dy }) => latest.current.onDrag(dy),
    }),
  ).current;
  // 자리의 높이가 정해진 다음에 맨 아래로 민다
  const toEnd = () => requestAnimationFrame(() => logRef.current?.scrollToEnd({ animated: false }));
  const canSend = !busy && draft.trim() !== '';
  const send = () => {
    if (canSend) onSend(draft.trim());
  };

  return (
    <View style={styles.root}>
      <View
        {...pan.panHandlers}
        style={styles.handle}
        hitSlop={{ top: space.md, bottom: space.md }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="채팅 크기"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => props.onGrow(e.nativeEvent.actionName === 'increment' ? 'talk' : 'video')}
      >
        <View style={styles.bar} />
      </View>
      <ScrollView
        ref={logRef}
        style={styles.fill}
        contentContainerStyle={styles.log}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={(_, height) => {
          onNeed(height + HANDLE_HEIGHT + size.cta);
          toEnd();
        }}
        onLayout={toEnd}
        onScrollBeginDrag={() => props.onGrow('talk')}
        accessibilityLiveRegion="polite"
      >
        {lines.map((line) =>
          line.from === 'me' ? (
            <View key={line.key} style={styles.me}>
              {line.target && <Text style={styles.meTarget}>{line.target}</Text>}
              <Text style={styles.meText}>{line.text}</Text>
            </View>
          ) : (
            <View key={line.key}>
              <Text style={styles.text}>{line.text}</Text>
              {line.choices && <Chips items={line.choices} onPress={(text) => onChoose(line.key, text)} />}
            </View>
          ),
        )}
        {busy && <ActivityIndicator style={styles.busy} color={colors.text} accessibilityLabel="답을 기다리고 있어요" />}
        {lines.length === 0 && (
          <View>
            <Text style={styles.text}>{target ? `${target}, 어떻게 바꿀까요?` : '무엇을 바꿀까요?'}</Text>
            <Chips items={hints.map((text) => ({ text }))} onPress={(text) => !busy && onSend(text)} />
          </View>
        )}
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
          placeholder={target ? '어떻게 할까요?' : '바꿀 것을 말해 주세요'}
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

const HANDLE_HEIGHT = 20;

const styles = StyleSheet.create({
  root: { flex: 1 },
  handle: { height: HANDLE_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  fill: { flex: 1 },
  log: { flexGrow: 1, justifyContent: 'flex-end', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  me: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    ...hand.small,
    backgroundColor: colors.text,
  },
  meTarget: { color: colors.line, fontFamily: fonts.regular, fontSize: fontSize.small },
  meText: { color: colors.bg, fontFamily: fonts.regular, fontSize: fontSize.body },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
  busy: { alignSelf: 'flex-start' },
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
    marginHorizontal: space.lg,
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
