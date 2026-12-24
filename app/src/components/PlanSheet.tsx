import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, ChevronUp } from 'lucide-react-native';

import { dayTitle } from '../data/calendar';
import type { Deal } from '../data/example';
import { dayKey, dayOf, PLAN_KINDS, timeKey, type Plan } from '../data/plans';
import { colors, disabledOpacity, fonts, fontSize, hand, hitArea, size, space } from '../theme';
import Button from './Button';
import { DialogView } from './Dialog';
import { kit, Section } from './kit';
import MonthView from './MonthView';

type Props = {
  plan: Plan;
  // 고를 수 있는 협찬. 없으면 칸을 두지 않는다
  deals: Deal[];
  onSave: (plan: Plan) => void;
  // 새 일정에는 없다
  onDelete?: () => void;
  onClose: () => void;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 10, 20, 30, 40, 50];

type ChoiceProps = { label: string; spoken?: string; on: boolean; disabled?: boolean; cell?: boolean; onPress: () => void };

const Choice = ({ label, spoken, on, disabled = false, cell = false, onPress }: ChoiceProps) => (
  <Pressable
    style={[styles.choice, cell && styles.cell, on && styles.choiceOn, disabled && styles.dim]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={spoken}
    accessibilityState={{ selected: on, disabled }}
  >
    <Text style={[kit.strong, on && styles.onDark]} maxFontSizeMultiplier={cell ? 1.4 : undefined}>
      {label}
    </Text>
  </Pressable>
);

type FieldProps = { label: string; value: string; open: boolean; onPress: () => void };

const Field = ({ label, value, open, onPress }: FieldProps) => {
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Pressable style={styles.field} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <Text style={kit.text}>{label}</Text>
      <Text style={[kit.strong, styles.value]}>{value}</Text>
      <Icon size={22} color={colors.text} />
    </Pressable>
  );
};

export default function PlanSheet({ plan, deals, onSave, onDelete, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState(plan);
  const [open, setOpen] = useState<'date' | 'time' | null>(null);
  const [asking, setAsking] = useState(false);
  const [month, setMonth] = useState(() => dayOf(plan.date));
  const { title, date, time, kind, dealId } = draft;
  const set = (part: Partial<Plan>) => setDraft((old) => ({ ...old, ...part }));
  const toggle = (part: 'date' | 'time') => {
    Keyboard.dismiss();
    setMonth(dayOf(date));
    setOpen(open === part ? null : part);
  };
  const ask = () => {
    Keyboard.dismiss();
    setAsking(true);
  };
  const [hour, minute] = time ? time.split(':').map(Number) : [null, null];
  const blank = title.trim() === '';

  return (
    <Modal
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={asking ? () => setAsking(false) : onClose}
      onShow={() => {
        if (!onDelete) inputRef.current?.focus();
      }}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable style={hitArea} onPress={onClose} accessibilityRole="button">
            <Text style={kit.strong} maxFontSizeMultiplier={1.4}>닫기</Text>
          </Pressable>
          <Text style={[kit.title, styles.name]} maxFontSizeMultiplier={1.4} accessibilityRole="header">
            {onDelete ? '일정 고치기' : '일정 추가'}
          </Text>
          <Pressable
            style={[hitArea, styles.done, blank && styles.dim]}
            onPress={() => onSave({ ...draft, title: title.trim() })}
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
          <TextInput
            ref={inputRef}
            style={styles.input}
            value={title}
            onChangeText={(text) => set({ title: text })}
            returnKeyType="done"
            placeholder="일정 제목"
            placeholderTextColor={colors.sub}
            accessibilityLabel="일정 제목"
          />
          <Field label="날짜" value={dayTitle(dayOf(date))} open={open === 'date'} onPress={() => toggle('date')} />
          {open === 'date' && (
            <MonthView
              month={month}
              selected={dayOf(date)}
              onMonth={setMonth}
              onSelect={(day) => {
                set({ date: dayKey(day) });
                setOpen(null);
              }}
            />
          )}
          <Field label="시간" value={time ?? '정하지 않았어요'} open={open === 'time'} onPress={() => toggle('time')} />
          {open === 'time' && (
            <>
              <Text style={kit.sub}>시</Text>
              <View style={styles.cells}>
                {HOURS.map((one) => (
                  <Choice
                    key={one}
                    cell
                    label={String(one)}
                    spoken={`${one}시`}
                    on={one === hour}
                    onPress={() => set({ time: timeKey(one, minute ?? 0) })}
                  />
                ))}
              </View>
              <Text style={kit.sub}>분</Text>
              <View style={styles.cells}>
                {MINUTES.map((one) => (
                  <Choice
                    key={one}
                    cell
                    label={String(one).padStart(2, '0')}
                    spoken={`${one}분`}
                    on={one === minute}
                    disabled={hour === null}
                    onPress={() => hour !== null && set({ time: timeKey(hour, one) })}
                  />
                ))}
              </View>
              {time && <Button small kind="secondary" label="시간 빼기" onPress={() => set({ time: null })} />}
            </>
          )}
          <Section>종류</Section>
          <View style={styles.choices}>
            {PLAN_KINDS.map((one) => (
              <Choice key={one} label={one} on={one === kind} onPress={() => set({ kind: one === kind ? null : one })} />
            ))}
          </View>
          {deals.length > 0 && (
            <>
              <Section>관련 협찬</Section>
              <View style={styles.choices}>
                {deals.map(({ id, short }) => (
                  <Choice key={id} label={short} on={id === dealId} onPress={() => set({ dealId: id === dealId ? null : id })} />
                ))}
              </View>
            </>
          )}
          {onDelete && (
            <View style={styles.delete}>
              <Button kind="secondary" label="일정 지우기" onPress={ask} />
            </View>
          )}
        </ScrollView>
      </View>
      {asking && onDelete && (
        <View style={StyleSheet.absoluteFill}>
          <DialogView
            dialog={{
              title: '일정을 지울까요?',
              body: `${plan.title} 일정이 사라져요.`,
              action: { label: '지우기', onPress: onDelete },
            }}
            onClose={() => setAsking(false)}
          />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.page, paddingVertical: space.sm },
  name: { flex: 1, textAlign: 'center' },
  done: { paddingHorizontal: space.md, ...hand.small, backgroundColor: colors.text },
  onDark: { color: colors.bg },
  dim: { opacity: disabledOpacity },
  body: { paddingHorizontal: space.page, paddingTop: space.sm },
  input: {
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
  field: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.cta },
  value: { flex: 1, textAlign: 'right' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  choice: { ...hitArea, paddingHorizontal: space.lg, ...hand.small, backgroundColor: colors.surface },
  choiceOn: { backgroundColor: colors.text },
  cells: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xs, marginBottom: space.md },
  cell: { width: `${100 / 6}%`, minWidth: 0, paddingHorizontal: 0, backgroundColor: colors.bg },
  delete: { marginTop: space.xl },
});
