import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, View, type TextInput } from 'react-native';

import { kindName } from '../data/calendar';
import type { Deal } from '../data/example';
import { PLAN_KINDS, timeKey, type Plan } from '../data/plans';
import { colors, disabledOpacity, hand, hitArea, space } from '../theme';
import Button from './Button';
import { DatePick, dateText, Field, FormSheet, Options, TitleInput } from './Form';
import { kit } from './kit';

type Props = {
  plan: Plan;
  // 고를 수 있는 협찬. 없으면 줄을 두지 않는다
  deals: Deal[];
  onSave: (plan: Plan) => void;
  // 새 일정에는 없다
  onDelete?: () => void;
  onClose: () => void;
};

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 10, 20, 30, 40, 50];
const NONE = '정하지 않았어요';

type CellProps = { label: string; spoken: string; on: boolean; disabled?: boolean; onPress: () => void };

const Cell = ({ label, spoken, on, disabled = false, onPress }: CellProps) => (
  <Pressable
    style={[styles.cell, on && styles.cellOn, disabled && styles.dim]}
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="button"
    accessibilityLabel={spoken}
    accessibilityState={{ selected: on, disabled }}
  >
    <Text style={[kit.text, on && styles.onDark]} maxFontSizeMultiplier={1.4}>
      {label}
    </Text>
  </Pressable>
);

export default function PlanSheet({ plan, deals, onSave, onDelete, onClose }: Props) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState(plan);
  const [open, setOpen] = useState<'date' | 'time' | 'kind' | 'deal' | null>(null);
  const { title, date, time, kind, dealId } = draft;
  const set = (part: Partial<Plan>) => setDraft((old) => ({ ...old, ...part }));
  const pick = (part: Partial<Plan>) => {
    set(part);
    setOpen(null);
  };
  const field = (part: typeof open) => ({ open: open === part, onPress: () => setOpen(open === part ? null : part) });
  const [hour, minute] = time ? time.split(':').map(Number) : [null, null];

  return (
    <FormSheet
      title={onDelete ? '일정 고치기' : '일정 추가'}
      blank={title.trim() === ''}
      changed={JSON.stringify(draft) !== JSON.stringify(plan)}
      onDone={() => onSave({ ...draft, title: title.trim() })}
      onClose={onClose}
      onShow={() => {
        if (!onDelete) inputRef.current?.focus();
      }}
      remove={onDelete && { label: '일정 지우기', title: '일정을 지울까요?', body: `${plan.title} 일정이 사라져요.`, onPress: onDelete }}
    >
      <TitleInput ref={inputRef} value={title} label="일정 제목" onChange={(text) => set({ title: text })} />
      <Field label="날짜" value={dateText(date)} {...field('date')}>
        <DatePick date={date} onPick={(next) => pick({ date: next })} />
      </Field>
      <Field label="시간" value={time ?? NONE} {...field('time')}>
        <Text style={kit.sub}>시</Text>
        <View style={styles.cells}>
          {HOURS.map((one) => (
            <Cell key={one} label={String(one)} spoken={`${one}시`} on={one === hour} onPress={() => set({ time: timeKey(one, minute ?? 0) })} />
          ))}
        </View>
        <Text style={kit.sub}>분</Text>
        <View style={styles.cells}>
          {MINUTES.map((one) => (
            <Cell
              key={one}
              label={String(one).padStart(2, '0')}
              spoken={`${one}분`}
              on={one === minute}
              disabled={hour === null}
              onPress={() => hour !== null && set({ time: timeKey(hour, one) })}
            />
          ))}
        </View>
        {time && <Button small kind="secondary" label="시간 빼기" onPress={() => pick({ time: null })} />}
      </Field>
      <Field label="종류" value={kind ? kindName(kind) : NONE} {...field('kind')}>
        <Options
          items={[...PLAN_KINDS.map((one) => ({ value: one, label: kindName(one) })), { value: null, label: '정하지 않기' }]}
          value={kind}
          onPick={(next) => pick({ kind: next })}
        />
      </Field>
      {deals.length > 0 && (
        <Field label="관련 협찬" value={deals.find(({ id }) => id === dealId)?.brand ?? '없어요'} {...field('deal')}>
          <Options
            items={[...deals.map(({ id, brand }) => ({ value: id, label: brand })), { value: null, label: '없음' }]}
            value={dealId}
            onPick={(next) => pick({ dealId: next })}
          />
        </Field>
      )}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  onDark: { color: colors.bg },
  dim: { opacity: disabledOpacity },
  cells: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xs, marginBottom: space.md },
  cell: { ...hitArea, width: `${100 / 6}%`, minWidth: 0, ...hand.small },
  cellOn: { backgroundColor: colors.text },
});
