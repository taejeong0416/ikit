import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CalendarDays, CalendarPlus, ChevronRight, ClipboardPaste, LayoutGrid, ListChecks } from 'lucide-react-native';

import Button from '../components/Button';
import { useDialog } from '../components/Dialog';
import { Body, kit, Pic, Row, Screen, Section, Slot } from '../components/kit';
import { MarkedText } from '../components/Marker';
import MonthView, { kindColor, type DayLabel } from '../components/MonthView';
import PlanSheet from '../components/PlanSheet';
import { dayTitle, dealEvents, entriesOn, firstDay, WEEKDAYS, type Entry } from '../data/calendar';
import { dateFrom, dealOf, DEALS, feeOf, sumOf, waitingPay, type Deal } from '../data/example';
import { dayKey, dayOf, dropPlan, listPlans, putPlan, savePlans, type Plan } from '../data/plans';
import { countWord } from '../data/suggestions';
import { newId } from '../editor/project';
import { colors, fonts, fontSize, hand, size, space } from '../theme';

type Props = {
  example: boolean;
  isDone: (dealId: string) => boolean;
  // 편집을 시작한 릴스의 표지와 남은 조건
  coverOf: (dealId: string) => string | undefined;
  leftOf: (dealId: string) => number | null;
  // 달력에서 고른 날짜. 목록을 볼 때는 null이다
  day: Date | null;
  onDay: (day: Date | null) => void;
  onOpenDeal: (dealId: string) => void;
  onEditDeal: (dealId: string) => void;
  onOpenIncome: () => void;
  onPaste: () => void;
};

const dayWord = (offset: number) =>
  offset === 0 ? '오늘' : offset === 1 ? '내일' : `${WEEKDAYS[dateFrom(offset).getDay()]}요일`;

const labelOf = ({ event, plan }: Entry): DayLabel =>
  plan
    ? { key: plan.id, text: plan.title, spoken: plan.title, kind: plan.kind }
    : { key: event.deal.id + event.kind, text: event.deal.short, spoken: `${event.deal.short} ${event.kind}`, kind: event.kind };

function Calendar({ example, isDone, onOpenDeal, day, onDay }: Props & { day: Date }) {
  const now = new Date();
  const { height } = useWindowDimensions();
  const dialog = useDialog();
  const [plans, setPlans] = useState(listPlans);
  const [editing, setEditing] = useState<Plan | null>(null);
  const events = example ? dealEvents(isDone, now) : [];
  const entries = entriesOn(events, plans, day);
  const change = (next: Plan[]) => {
    savePlans(next);
    setPlans(next);
    setEditing(null);
  };
  const add = () => setEditing({ id: newId('s'), title: '', date: dayKey(day), kind: null, time: null, dealId: null });
  const remove = ({ id, title }: Plan) =>
    dialog({
      title: '일정을 지울까요?',
      body: `${title} 일정이 사라져요.`,
      action: { label: '지우기', onPress: () => change(dropPlan(plans, id)) },
    });
  const subOf = ({ time, kind, dealId }: Plan) =>
    [time, kind, example && dealOf(dealId)?.brand].filter(Boolean).join(', ') || '직접 추가한 일정';

  return (
    <>
      <MonthView
        month={day}
        selected={day}
        lines={height < 700 ? 2 : 3}
        labelsOn={(date) => entriesOn(events, plans, date).map(labelOf)}
        onMonth={(month) => onDay(firstDay(month))}
        onSelect={onDay}
      />
      <View style={styles.keys}>
        {([['답장', '답장'], ['게시', '게시'], ['그 밖의 일정', null]] as const).map(([name, kind]) => (
          <View key={name} style={styles.key}>
            <View style={[styles.dot, { backgroundColor: kindColor(kind) }]} />
            <Text style={kit.sub}>{name}</Text>
          </View>
        ))}
      </View>
      <View style={styles.dayHead}>
        <Text style={[kit.title, styles.fill]} accessibilityRole="header">
          {`${dayKey(day) === dayKey(now) ? '오늘, ' : ''}${dayTitle(day)}`}
        </Text>
        <Button small kind="secondary" label="일정 추가" onPress={add} />
      </View>
      {entries.map((entry) => {
        const { key, spoken } = labelOf(entry);
        const { event, plan } = entry;
        if (plan) return <Row key={key} title={spoken} sub={subOf(plan)} onPress={() => setEditing(plan)} />;
        const { deal, kind } = event;
        return (
          <Row
            key={key}
            title={`${deal.brand} ${kind}`}
            sub={kind === '답장' ? `${deal.replyAt}까지` : deal.work}
            onPress={() => onOpenDeal(deal.id)}
          />
        );
      })}
      {entries.length === 0 && <Text style={kit.sub}>일정이 없어요.</Text>}
      {editing && (
        <PlanSheet
          plan={editing}
          deals={example ? DEALS : []}
          onSave={(plan) => {
            change(putPlan(plans, plan));
            onDay(dayOf(plan.date));
          }}
          onDelete={plans.includes(editing) ? () => remove(editing) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function List(props: Props) {
  const { isDone, coverOf, leftOf, onOpenDeal, onEditDeal, onOpenIncome } = props;
  const offers = DEALS.filter((deal) => deal.stage === '제안');
  const waiting = offers.filter((deal) => !isDone(deal.id));
  const making = DEALS.filter((deal) => deal.stage === '제작');
  const makingSub = (deal: Deal) => {
    const when = `${dayWord(deal.postIn!)} 게시`;
    const left = leftOf(deal.id);
    if (isDone(deal.id)) return '완성본을 만들었어요';
    if (left === null) return `${when}, ${deal.work}`;
    return `${when}, ${left > 0 ? `${countWord(left)} 가지 남음` : '조건을 다 지켰어요'}`;
  };
  const groups: [string, Deal[]][] = [
    ['답을 기다리는 중', offers.filter((deal) => isDone(deal.id))],
    ['방문할 곳', DEALS.filter((deal) => deal.stage === '방문')],
    ['입금을 기다리는 중', DEALS.filter((deal) => deal.stage === '게시')],
    ['끝난 협찬', DEALS.filter((deal) => deal.stage === '정산')],
  ];
  return (
    <>
      <Pressable style={({ pressed }) => [styles.pay, pressed && styles.dim]} onPress={onOpenIncome} accessibilityRole="button">
        <Text style={[kit.strong, styles.fill]}>받을 돈</Text>
        <MarkedText style={styles.payText}>{`*${sumOf(waitingPay())}만 원*`}</MarkedText>
        <ChevronRight size={22} color={colors.text} />
      </Pressable>

      {waiting.length > 0 && (
        <>
          <Section>{`답할 제안 ${waiting.length}`}</Section>
          <View style={styles.pair}>
            {waiting.map((deal) => (
              <Pressable
                key={deal.id}
                style={({ pressed }) => [kit.card, styles.offer, pressed && styles.dim]}
                onPress={() => onOpenDeal(deal.id)}
                accessibilityRole="button"
              >
                <Text style={[kit.sub, styles.until]}>{`${dayWord(deal.replyIn!)}까지`}</Text>
                <Text style={kit.text}>{deal.short}</Text>
                <Text style={styles.fee}>{feeOf(deal)}</Text>
                <Text style={kit.sub}>{`물어볼 것 ${deal.asks.length}개`}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <Section>{`만드는 중 ${making.length}`}</Section>
      <View style={styles.pair}>
        {making.map((deal) => {
          const cover = coverOf(deal.id);
          return (
            <Pressable
              key={deal.id}
              style={({ pressed }) => [styles.fill, pressed && styles.dim]}
              onPress={() => (cover ? onOpenDeal(deal.id) : onEditDeal(deal.id))}
              onLongPress={() => onOpenDeal(deal.id)}
              accessibilityRole="button"
            >
              {cover ? <Pic cover={cover} style={styles.cover} /> : <Slot label="영상 넣기" style={styles.cover} />}
              <Body>{deal.amount === null ? deal.brand : `${deal.short} ${feeOf(deal)}`}</Body>
              <Body style={kit.sub}>{makingSub(deal)}</Body>
            </Pressable>
          );
        })}
      </View>

      {groups.map(
        ([title, deals]) =>
          deals.length > 0 && (
            <View key={title}>
              <Section>{title}</Section>
              {deals.map((deal) => (
                <Row
                  key={deal.id}
                  title={deal.brand}
                  sub={deal.stage === '제안' ? '답장을 보냈어요' : deal.due}
                  right={feeOf(deal)}
                  onPress={() => onOpenDeal(deal.id)}
                />
              ))}
            </View>
          ),
      )}
    </>
  );
}

function Empty({ onPaste }: Pick<Props, 'onPaste'>) {
  const icon = (Icon: typeof ListChecks) => (
    <View style={styles.icon}>
      <Icon size={24} color={colors.text} />
    </View>
  );
  return (
    <>
      <View style={styles.box}>
        <ClipboardPaste size={24} color={colors.text} />
        <Button label="제안 붙여 넣기" onPress={onPaste} />
        <Text style={kit.sub}>DM, 메일, 체험단 링크 모두 돼요</Text>
      </View>
      <Row left={icon(ListChecks)} title="빠진 조건 찾기" sub="답장 전에 물어볼 것을 알려 줄게요" onPress={onPaste} />
      <Row left={icon(CalendarPlus)} title="하고 있는 협찬 넣기" sub="마감과 입금일을 달력에 적어 줄게요" onPress={onPaste} />
    </>
  );
}

export default function DealsScreen(props: Props) {
  const { example, isDone, day, onDay, onPaste } = props;
  const toReply = DEALS.filter((deal) => deal.stage === '제안' && !isDone(deal.id)).length;
  const headline = () => {
    if (day) return undefined;
    if (!example) return '받은 제안을\n붙여 넣어 주세요';
    return toReply > 0 ? `답장할 제안이\n${countWord(toReply)} 개 있어요` : '답장을 모두\n보냈어요';
  };
  return (
    <Screen
      name="협찬"
      headline={headline()}
      above={
        <View style={styles.tabs} accessibilityRole="tablist">
          {([['목록', LayoutGrid, false], ['달력', CalendarDays, true]] as const).map(([name, Icon, value]) => {
            const on = (day !== null) === value;
            return (
              <Pressable
                key={name}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => !on && onDay(value ? dateFrom(0) : null)}
                hitSlop={4}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Icon size={20} color={on ? colors.bg : colors.sub} />
                <Text style={[kit.strong, { color: on ? colors.bg : colors.sub }]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
      }
    >
      {day ? <Calendar {...props} day={day} /> : example ? <List {...props} /> : <Empty onPaste={onPaste} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: 0.6 },
  tabs: { flexDirection: 'row', minHeight: size.hit, padding: space.xs, marginBottom: space.sm, ...hand.button, backgroundColor: colors.raised },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, ...hand.small },
  tabOn: { backgroundColor: colors.text },
  pay: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.hit },
  payText: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.title, lineHeight: 28 },
  pair: { flexDirection: 'row', gap: space.md },
  offer: { flex: 1, padding: space.lg },
  until: { marginBottom: space.md, color: colors.text, fontFamily: fonts.semibold },
  fee: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title, lineHeight: 28 },
  cover: { height: 104, marginBottom: space.sm },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, marginVertical: space.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, marginBottom: space.sm },
  box: {
    alignItems: 'center',
    gap: space.lg,
    marginVertical: space.md,
    paddingVertical: space.xl,
    ...hand.card,
    backgroundColor: colors.surface,
  },
  icon: { width: 44, alignItems: 'center' },
});
