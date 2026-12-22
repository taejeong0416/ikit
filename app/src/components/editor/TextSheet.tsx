import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type Props = {
  title: string;
  placeholder: string;
  // 줄을 바꿀 수 있는 글인지
  multiline?: boolean;
  initialText: string;
  // 뒤의 영상을 어둡게 가리지 않는다
  clear?: boolean;
  onChange?: (text: string) => void;
  // 입력 칸 위 가장자리가 놓인 높이
  onTop?: (y: number) => void;
  onDone: (text: string) => void;
  onClose: () => void;
};

export default function TextSheet(props: Props) {
  const { title, placeholder, multiline = false, initialText, clear = false, onChange, onTop, onDone, onClose } = props;
  const insets = useSafeAreaInsets();
  const hiddenRef = useRef(() => {});
  const rootRef = useRef<ComponentRef<typeof View>>(null);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const textRef = useRef(initialText);
  const keyboardTop = useRef<number | null>(null);
  const [bottom, setBottom] = useState(0);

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
    const hide = Keyboard.addListener('keyboardDidHide', () => hiddenRef.current());
    const timer = setTimeout(() => inputRef.current?.setSelection(initialText.length, initialText.length), 100);
    return () => {
      show.remove();
      hide.remove();
      clearTimeout(timer);
    };
  }, [place, initialText]);

  return (
    <View ref={rootRef} style={[styles.root, clear && styles.clear]} onLayout={place}>
      <View
        style={[styles.sheet, { bottom, paddingBottom: space.lg + (bottom === 0 ? insets.bottom : 0) }]}
        onLayout={(e) => onTop?.(e.nativeEvent.layout.y)}
      >
        <View style={styles.header}>
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>닫기</Text>
          </Pressable>
          <Text style={styles.title}>{title}</Text>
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
          onChangeText={(text) => {
            textRef.current = text;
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
      </View>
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
