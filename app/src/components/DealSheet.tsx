import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, Switch, Text, View, type TextInput } from 'react-native';

import { datesOf, STAGES, tidyDeal, type SavedDeal } from '../data/deals';
import type { Stage } from '../data/example';
import { feeText, readFee } from '../data/tax';
import { colors, size, space } from '../theme';
import Button from './Button';
import { DatePick, dateText, Field, FieldInput, FormSheet, Options, TitleInput } from './Form';
import { kit } from './kit';

type Props = {
  deal: SavedDeal;
  onSave: (deal: SavedDeal) => void;
  // 새로 적을 때는 없다
  onDelete?: () => void;
  onClose: () => void;
};

const STAGE_NAME: Record<Stage, string> = {
  제안: '답할 제안',
  방문: '방문할 곳',
  제작: '만드는 중',
  게시: '입금을 기다리는 중',
  정산: '끝난 협찬',
};

export default function DealSheet({ deal, onSave, onDelete, onClose }: Props) {
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [draft, setDraft] = useState(deal);
  // "27."처럼 적는 중인 글을 지키려고 숫자와 따로 둔다
  const [fee, setFee] = useState(deal.amount === null ? '' : String(deal.amount));
  const [open, setOpen] = useState<string | null>(null);
  const { brand, work, amount, product, stage } = draft;
  const set = (part: Partial<SavedDeal>) => setDraft((old) => ({ ...old, ...part }));
  const pick = (part: Partial<SavedDeal>) => {
    set(part);
    setOpen(null);
  };
  const field = (part: typeof open) => ({ open: open === part, onPress: () => setOpen(open === part ? null : part) });

  return (
    <FormSheet
      title={onDelete ? '협찬 고치기' : '직접 적기'}
      blank={brand.trim() === ''}
      changed={JSON.stringify(draft) !== JSON.stringify(deal)}
      onDone={() => onSave(tidyDeal(draft, deal))}
      onClose={onClose}
      onShow={() => {
        if (!onDelete) inputRef.current?.focus();
      }}
      remove={onDelete && { label: '협찬 지우기', title: '협찬을 지울까요?', body: `${deal.brand} 협찬이 목록과 달력에서 사라져요.`, onPress: onDelete }}
    >
      <TitleInput ref={inputRef} value={brand} label="브랜드 이름" onChange={(text) => set({ brand: text })} />
      <FieldInput label="할 일" value={work} placeholder="예: 릴스 1편" onChange={(text) => set({ work: text })} />
      <FieldInput
        label="금액(만 원)"
        value={fee}
        placeholder="모르면 비워 두세요"
        numeric
        note={amount === null ? undefined : feeText(amount)}
        onChange={(text) => {
          setFee(text);
          set({ amount: readFee(text) });
        }}
      />
      {amount === null && (
        <View style={styles.product}>
          <Text style={[kit.text, styles.fill]}>돈 없이 제품만 받아요</Text>
          <Switch
            value={product}
            onValueChange={(on) => set({ product: on })}
            trackColor={{ false: colors.line, true: colors.text }}
            thumbColor={colors.bg}
            accessibilityLabel="돈 없이 제품만 받아요"
          />
        </View>
      )}
      <Field label="단계" value={STAGE_NAME[stage]} {...field('stage')}>
        <Options items={STAGES.map((one) => ({ value: one, label: STAGE_NAME[one] }))} value={stage} onPick={(next) => pick({ stage: next })} />
      </Field>
      {datesOf(draft).map(({ key, label }) => (
        <Field key={key} label={label} value={dateText(draft[key])} {...field(key)}>
          <DatePick date={draft[key]} onPick={(date) => pick({ [key]: date })} />
          {draft[key] && <Button small kind="secondary" label="날짜 빼기" onPress={() => pick({ [key]: null })} />}
        </Field>
      ))}
    </FormSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  product: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.cta },
});
