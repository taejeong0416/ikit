import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ArrowUp, X } from 'lucide-react-native';

import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, outline, size, space } from '../../theme';
import { Mine, Theirs, Waiting } from '../Chat';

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
  // 끌어온 컷을 놓으면 입력 칸에 들어가는 자리에 왔는지
  dropping: boolean;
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
  const { lines, target, hints, busy, draft, dropping, onDraft, onSend, onChoose, onClearTarget, onNeed } = props;
  const logRef = useRef<ComponentRef<typeof ScrollView>>(null);
  // 채팅을 열 때 이미 있던 말
  const [old] = useState(() => new Set(lines.map(({ key }) => key)));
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
            <Mine key={line.key} text={line.text} target={line.target} fresh={!old.has(line.key)} />
          ) : (
            <View key={line.key}>
              <Theirs text={line.text} fresh={!old.has(line.key)} />
              {line.choices && <Chips items={line.choices} onPress={(text) => onChoose(line.key, text)} />}
            </View>
          ),
        )}
        {busy && <Waiting />}
        {lines.length === 0 && (
          <View>
            <Theirs text={target ? `${target}, 어떻게 바꿀까요?` : '무엇을 바꿀까요?'} />
            <Chips items={hints.map((text) => ({ text }))} onPress={(text) => !busy && onSend(text)} />
          </View>
        )}
      </ScrollView>
      <View style={[styles.ask, dropping && styles.dropping]}>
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

const HANDLE_HEIGHT = 20;

const styles = StyleSheet.create({
  root: { flex: 1 },
  handle: { height: HANDLE_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  fill: { flex: 1 },
  log: { flexGrow: 1, justifyContent: 'flex-end', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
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
  dropping: { backgroundColor: colors.high },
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
