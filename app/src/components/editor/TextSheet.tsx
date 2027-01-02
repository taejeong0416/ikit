import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import Button from '../Button';
import { DialogView, discardDialog } from '../Dialog';

// 창을 닫지 않고 옆 글로 가거나 글을 나누고 합친다
export type TextSteps = {
  // 입력 칸의 글을 initialText로 바꿀 때마다 달라지는 값
  version: number;
  before: boolean;
  after: boolean;
  onStep: (step: -1 | 1, text: string) => void;
  // 할 수 없으면 이유를 돌려준다
  onSplit?: (text: string, cursor: number) => string | null;
  onJoin?: (text: string) => string | null;
};

type Props = {
  title: string;
  placeholder: string;
  // 줄을 바꿀 수 있는 글인지
  multiline?: boolean;
  initialText: string;
  // 뒤의 영상을 어둡게 가리지 않는다
  clear?: boolean;
  steps?: TextSteps;
  onChange?: (text: string) => void;
  // 입력 칸 위 가장자리가 놓인 높이
  onTop?: (y: number) => void;
  onDone: (text: string) => void;
  onClose: () => void;
};

export default function TextSheet(props: Props) {
  const { title, placeholder, multiline = false, initialText, clear = false, steps, onChange, onTop, onDone, onClose } = props;
  const insets = useSafeAreaInsets();
  const hiddenRef = useRef(() => {});
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const textRef = useRef(initialText);
  const cursor = useRef(initialText.length);
  const [reason, setReason] = useState<string | null>(null);
  const keyboardTop = useRef<number | null>(null);
  const [bottom, setBottom] = useState(0);
  // 적던 것을 버릴지 묻는 중인지. 키보드가 내려가도 완료로 보지 않는다
  const askingRef = useRef(false);
  const [asking, setAsking] = useState(false);
  const ask = (on: boolean) => {
    askingRef.current = on;
    setAsking(on);
  };
  const cancel = () => {
    if (textRef.current === initialText) return onClose();
    ask(true);
    Keyboard.dismiss();
  };
  const keepWriting = () => {
    ask(false);
    // 버리기를 눌러도 먼저 불리므로 창이 남아 있을 때만 다시 쓰게 한다
    setTimeout(() => inputRef.current?.focus());
  };
  useEffect(() => {
    if (!asking) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      keepWriting();
      return true;
    });
    return () => subscription.remove();
  }, [asking]);

  // 입력 칸을 다시 만들면 키보드가 닫히므로 글만 바꾼다. 한 번 그린 뒤에는 value를 비워 한글 조합을 막지 않는다
  const version = steps?.version;
  const [shown, setShown] = useState(version);
  const [swap, setSwap] = useState<string>();
  if (shown !== version) {
    setShown(version);
    setSwap(initialText);
    setReason(null);
  }
  useEffect(() => {
    if (swap === undefined) return;
    textRef.current = swap;
    cursor.current = swap.length;
    setSwap(undefined);
  }, [swap]);

  // 키보드 위 가장자리와 이 화면 아래 가장자리의 차이만큼 띄운다. 창이 줄어드는 기기에서는 0이다
  const place = useCallback(() => {
    rootRef.current?.measureInWindow((_x, y, _w, height) => {
      const top = keyboardTop.current;
      setBottom(top === null ? 0 : Math.max(0, Math.round(y + height - top)));
    });
  }, []);

  useEffect(() => {
    // 쓴 글이 사라지지 않게 키보드를 내리면 완료로 본다
    hiddenRef.current = () => (textRef.current.trim() === '' ? onClose() : onDone(textRef.current));
  });

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => {
      keyboardTop.current = e.endCoordinates.screenY;
      place();
    });
    // 키보드가 열려 있을 때의 시스템 뒤로 가기는 키보드만 닫고 앱에 오지 않는다
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      if (!askingRef.current) return hiddenRef.current();
      keyboardTop.current = null;
      place();
    });
    const timer = setTimeout(() => inputRef.current?.setSelection(initialText.length, initialText.length), 100);
    return () => {
      show.remove();
      hide.remove();
      clearTimeout(timer);
    };
  }, [place, initialText]);

  const arrow = (label: string, Icon: LucideIcon, enabled: boolean, step: -1 | 1) => (
    <Pressable
      style={[hitArea, !enabled && styles.dim]}
      onPress={() => steps?.onStep(step, textRef.current)}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
    >
      <Icon size={24} color={colors.text} />
    </Pressable>
  );

  return (
    <View ref={rootRef} style={[styles.root, clear && styles.clear]} onLayout={place}>
      <View
        style={[styles.sheet, { bottom, paddingBottom: space.lg + (bottom === 0 ? insets.bottom : 0) }]}
        onLayout={(e) => onTop?.(e.nativeEvent.layout.y)}
      >
        <View style={styles.header}>
          <Pressable style={styles.close} onPress={cancel} accessibilityRole="button">
            <Text style={styles.closeText}>취소</Text>
          </Pressable>
          {steps && arrow('이전 자막', ChevronLeft, steps.before, -1)}
          <Text style={styles.title}>{title}</Text>
          {steps && arrow('다음 자막', ChevronRight, steps.after, 1)}
          <Pressable
            style={styles.done}
            onPress={() => onDone(textRef.current)}
            accessibilityRole="button"
          >
            <Text style={styles.doneText}>완료</Text>
          </Pressable>
        </View>
        <TextInput
          ref={inputRef}
          style={[styles.input, multiline && styles.multiline, clear && styles.short]}
          defaultValue={initialText}
          value={swap}
          onSelectionChange={(e) => {
            cursor.current = e.nativeEvent.selection.start;
          }}
          onChangeText={(text) => {
            textRef.current = text;
            setReason(null);
            onChange?.(text);
          }}
          autoFocus
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          returnKeyType={multiline ? undefined : 'done'}
          placeholder={placeholder}
          placeholderTextColor={colors.sub}
          accessibilityLabel={title}
        />
        {steps?.onSplit && steps.onJoin && (
          <View style={styles.cuts}>
            <Button
              label="커서에서 나누기"
              kind="secondary"
              small
              onPress={() => setReason(steps.onSplit!(textRef.current, cursor.current))}
            />
            <Button
              label="다음과 합치기"
              kind="secondary"
              small
              onPress={() => setReason(steps.onJoin!(textRef.current))}
            />
          </View>
        )}
        {reason && (
          <Text style={styles.reason} accessibilityLiveRegion="polite">
            {reason}
          </Text>
        )}
      </View>
      {asking && (
        <View style={StyleSheet.absoluteFill}>
          <DialogView dialog={discardDialog(onClose)} onClose={keepWriting} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  clear: { backgroundColor: 'transparent' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    gap: space.sm,
    padding: space.lg,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.surface,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dim: { opacity: disabledOpacity },
  cuts: { flexDirection: 'row', gap: space.sm },
  reason: { color: colors.warn, fontFamily: fonts.regular, fontSize: fontSize.body },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  close: { ...hitArea, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  closeText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  done: { ...hitArea, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.text },
  doneText: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body },
  input: {
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.large,
  },
  // 영상이 보이게 한 줄에서 시작해 글이 늘면 커진다
  short: { minHeight: size.hit, maxHeight: 96 },
  multiline: { minHeight: 96, maxHeight: 160 },
});
