import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, ChevronUp } from 'lucide-react-native';

import { dayTitle } from '../data/calendar';
import { dayKey, dayOf } from '../data/plans';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, size, space } from '../theme';
import Button from './Button';
import { DialogView, discardDialog, useHostedDialog } from './Dialog';
import { kit } from './kit';
import MonthView from './MonthView';

type SheetProps = {
  title: string;
  // 꼭 적어야 할 것이 비어 있는지
  blank: boolean;
  // 닫으면 사라지는 것이 있는지
  changed: boolean;
  onDone: () => void;
  onClose: () => void;
  onShow?: () => void;
  // 새로 적을 때는 없다
  remove?: { label: string; title: string; body: string; onPress: () => void };
  children: ReactNode;
};

// 일정이나 협찬을 적는 창
export function FormSheet({ title, blank, changed, onDone, onClose, onShow, remove, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState<'remove' | 'close' | null>(null);
  const hosted = useHostedDialog();
  const close = () => {
    if (!changed) return onClose();
    Keyboard.dismiss();
    setAsking('close');
  };
  return (
    <Modal
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={hosted.dialog ? hosted.close : asking ? () => setAsking(null) : close}
      onShow={onShow}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable style={hitArea} onPress={close} accessibilityRole="button">
            <Text style={kit.strong} maxFontSizeMultiplier={1.4}>취소</Text>
          </Pressable>
          <Text style={[kit.title, styles.name]} maxFontSizeMultiplier={1.4} accessibilityRole="header">
            {title}
          </Text>
          <Pressable
            style={[hitArea, styles.done, blank && styles.dim]}
            onPress={onDone}
            disabled={blank}
            accessibilityRole="button"
            accessibilityState={{ disabled: blank }}
          >
            <Text style={[kit.strong, styles.onDark]} maxFontSizeMultiplier={1.4}>완료</Text>
          </Pressable>
        </View>
        {/* 키보드에 가리지 않게 입력 칸을 맨 위에 둔다 */}
        <ScrollView
          contentContainerStyle={[styles.body, { paddingBottom: space.xl + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {children}
          {remove && (
            <View style={styles.remove}>
              <Button
                kind="secondary"
                label={remove.label}
                onPress={() => {
                  Keyboard.dismiss();
                  setAsking('remove');
                }}
              />
            </View>
          )}
        </ScrollView>
      </View>
      {asking === 'close' && (
        <View style={StyleSheet.absoluteFill}>
          <DialogView dialog={discardDialog(onClose)} onClose={() => setAsking(null)} />
        </View>
      )}
      {asking === 'remove' && remove && (
        <View style={StyleSheet.absoluteFill}>
          <DialogView
            dialog={{ title: remove.title, body: remove.body, action: { label: '지우기', onPress: remove.onPress } }}
            onClose={() => setAsking(null)}
          />
        </View>
      )}
      {hosted.dialog && (
        <View style={StyleSheet.absoluteFill}>
          <DialogView dialog={hosted.dialog} onClose={hosted.close} />
        </View>
      )}
    </Modal>
  );
}

type TitleProps = { ref?: Ref<ComponentRef<typeof TextInput>>; value: string; label: string; onChange: (text: string) => void };

// 맨 위의 큰 입력 칸
export const TitleInput = ({ ref, value, label, onChange }: TitleProps) => (
  <TextInput
    ref={ref}
    style={styles.title}
    value={value}
    onChangeText={onChange}
    returnKeyType="done"
    placeholder={label}
    placeholderTextColor={colors.sub}
    accessibilityLabel={label}
  />
);

type FieldProps = { label: string; value: string; open: boolean; onPress: () => void; children?: ReactNode };

// 누르면 아래에 고를 것이 펼쳐지는 줄
export const Field = ({ label, value, open, onPress, children }: FieldProps) => {
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <>
      <Pressable
        style={styles.field}
        onPress={() => {
          Keyboard.dismiss();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={kit.text}>{label}</Text>
        <Text style={[kit.strong, styles.value]}>{value}</Text>
        <Icon size={20} color={colors.sub} />
      </Pressable>
      {open && children}
    </>
  );
};

type InputProps = { label: string; value: string; placeholder: string; numeric?: boolean; note?: string; onChange: (text: string) => void };

// note는 적은 것을 어떻게 읽었는지 칸 아래에 적는 말이다
export const FieldInput = ({ label, value, placeholder, numeric = false, note, onChange }: InputProps) => (
  <>
    <View style={styles.field}>
      <Text style={kit.text}>{label}</Text>
      <TextInput
        style={[styles.value, styles.input]}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : undefined}
        returnKeyType="done"
        placeholder={placeholder}
        placeholderTextColor={colors.sub}
        accessibilityLabel={label}
      />
    </View>
    {note && <Text style={[kit.sub, kit.right]} accessibilityLiveRegion="polite">{note}</Text>}
  </>
);

type OptionsProps<T> = { items: readonly { value: T; label: string }[]; value: T; onPick: (value: T) => void };

export const Options = <T,>({ items, value, onPick }: OptionsProps<T>) => (
  <View style={styles.options}>
    {items.map((one) => {
      const on = one.value === value;
      return (
        <Pressable
          key={one.label}
          style={styles.option}
          onPress={() => onPick(one.value)}
          accessibilityRole="button"
          accessibilityState={{ selected: on }}
        >
          <Text style={[on ? kit.strong : kit.text, styles.optionText]}>{one.label}</Text>
          {on && <Check size={20} color={colors.text} />}
        </Pressable>
      );
    })}
  </View>
);

type DateProps = { date: string | null; onPick: (date: string) => void };

export function DatePick({ date, onPick }: DateProps) {
  const day = date ? dayOf(date) : null;
  const [month, setMonth] = useState(() => day ?? new Date());
  return <MonthView month={month} selected={day ?? new Date(0)} onMonth={setMonth} onSelect={(next) => onPick(dayKey(next))} />;
}
export const dateText = (date: string | null) => (date ? dayTitle(dayOf(date)) : '정하지 않았어요');

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.page, paddingVertical: space.sm },
  name: { flex: 1, textAlign: 'center' },
  done: { paddingHorizontal: space.md, ...hand.small, backgroundColor: colors.text },
  onDark: { color: colors.bg },
  dim: { opacity: disabledOpacity },
  body: { paddingHorizontal: space.page, paddingTop: space.sm },
  title: {
    minHeight: size.cta,
    marginBottom: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    ...hand.button,
    backgroundColor: colors.surface,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: fontSize.large,
  },
  field: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.cta },
  value: { flex: 1, textAlign: 'right' },
  input: { minHeight: size.hit, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  options: { marginBottom: space.sm, paddingHorizontal: space.lg, ...hand.card, backgroundColor: colors.surface },
  option: { flexDirection: 'row', alignItems: 'center', minHeight: size.hit },
  optionText: { flex: 1 },
  remove: { marginTop: space.xl },
});
