import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { CalendarDays, ChevronRight, ClipboardList, ClipboardPaste, LayoutList, Link, Mail, MessageCircle, PenLine, Plus } from 'lucide-react-native';

import Button from '../components/Button';
import { kit, Pic, Row, RowIcon, Screen, Section, Slot } from '../components/kit';
import { MarkedText } from '../components/Marker';
import MonthView, { kindColor, type DayLabel } from '../components/MonthView';
import PlanSheet from '../components/PlanSheet';
import Press from '../components/Press';
import { CAN_CONNECT } from '../data/channel';
import { dayTitle, dealEvents, entriesOn, firstDay, kindName, WEEKDAYS, type Entry } from '../data/calendar';
import { dateFrom, dayFrom, feeOf, lateDays, latePay, sumOf, waitingPay, type Deal } from '../data/example';
import { dayKey, dayOf, dropPlan, putPlan, type Plan } from '../data/plans';
import { countWord, dayRank, keptText } from '../data/suggestions';
import { feeText } from '../data/tax';
import { newId } from '../editor/project';
import { colors, fonts, fontSize, hand, hitArea, size, space } from '../theme';

type AddProps = { onPaste: () => void; onType: () => void; onConnect: () => void };
type Props = {
  deals: Deal[];
  // 안 하기로 한 협찬
  dropped: Deal[];
  // 답장했는지와 완성본을 만들었는지
  isDone: (dealId: string) => boolean;
  isMade: (dealId: string) => boolean;
  // 편집을 시작한 릴스의 표지와 남은 조건
  coverOf: (dealId: string) => string | undefined;
  leftOf: (dealId: string) => number | null;
  skippedOf: (dealId: string) => number;
  // 달력에서 고른 날짜. 목록을 볼 때는 null이다
  day: Date | null;
  onDay: (day: Date | null) => void;
  // 직접 추가한 일정
  plans: Plan[];
  onPlans: (plans: Plan[]) => void;
  // 일정을 적는 창이 열리고 닫힐 때 부른다
  onPlanning: (on: boolean) => void;
  // 인스타그램을 연결했는지
  connected: boolean;
  onOpenDeal: (dealId: string) => void;
  onOpenIncome: () => void;
  onAdd: () => void;
  add: AddProps;
};

// 이번 주 안의 날은 요일로, 지났거나 먼 날은 날짜로 적는다
const dayWord = (offset: number) =>
  offset === 0 ? '오늘' : offset === 1 ? '내일' : offset > 1 && offset < 7 ? `${WEEKDAYS[dateFrom(offset).getDay()]}요일` : dayFrom(offset);

// 제안이 들어온 곳
const iconOf = (source: string) =>
  /DM/i.test(source) ? MessageCircle : /메일|mail|outlook/i.test(source) ? Mail : /링크/.test(source) ? Link : /폼/.test(source) ? ClipboardList : PenLine;

const Connect = ({ onPress }: { onPress: () => void }) => (
  <Row left={<RowIcon icon={MessageCircle} />} title="인스타그램 연결하기" sub="DM으로 온 협찬 제안을 찾아 줄게요" onPress={onPress} />
);

// 협찬을 넣는 방법
const AddWays = ({ onPaste, onType }: Omit<AddProps, 'onConnect'>) => (
  <>
    <Row left={<RowIcon icon={ClipboardPaste} />} title="받은 글 붙여 넣기" sub="DM, 메일, 체험단 글에서 조건과 마감을 찾아요" onPress={onPaste} />
    <Row left={<RowIcon icon={PenLine} />} title="직접 적기" sub="브랜드 이름만 있어도 넣을 수 있어요" onPress={onType} />
  </>
);

export const AddDealScreen = ({ onBack, connected, ...ways }: AddProps & { connected: boolean; onBack: () => void }) => (
  <Screen onBack={onBack} headline={'협찬을 어떻게\n넣을까요?'}>
    <View style={styles.ways}>
      <AddWays {...ways} />
      {!connected && CAN_CONNECT && <Connect onPress={ways.onConnect} />}
    </View>
  </Screen>
);

const labelOf = ({ event, plan }: Entry): DayLabel =>
  plan
    ? { key: plan.id, text: plan.title, spoken: plan.title, kind: plan.kind }
    : { key: event.deal.id + event.kind, text: event.deal.short, spoken: `${event.deal.short} ${kindName(event.kind)}`, kind: event.kind };

function Calendar({ deals, isDone, onOpenDeal, day, onDay, plans, onPlans, onPlanning }: Props & { day: Date }) {
  const now = new Date();
  const { height } = useWindowDimensions();
  const [editing, setEditing] = useState<Plan | null>(null);
  useEffect(() => {
    onPlanning(editing !== null);
    return () => onPlanning(false);
  }, [editing]);
  const events = dealEvents(deals, isDone, now);
  const entries = entriesOn(events, plans, day);
  const change = (next: Plan[]) => {
    onPlans(next);
    setEditing(null);
  };
  const add = () => setEditing({ id: newId('s'), title: '', date: dayKey(day), kind: null, time: null, dealId: null });
  const subOf = ({ time, kind, dealId }: Plan) =>
    [time, kind && kindName(kind), deals.find((deal) => deal.id === dealId)?.brand].filter(Boolean).join(', ') || '직접 추가한 일정';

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
        {([['답장', '답장'], ['올리기', '게시'], ['그 밖의 일정', null]] as const).map(([name, kind]) => (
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
            title={`${deal.brand} ${kindName(kind)}`}
            sub={kind === '답장' && deal.replyAt ? `${deal.replyAt}까지` : deal.work}
            onPress={() => onOpenDeal(deal.id)}
          />
        );
      })}
      {entries.length === 0 && <Text style={kit.sub}>일정이 없어요.</Text>}
      {editing && (
        <PlanSheet
          plan={editing}
          deals={deals}
          onSave={(plan) => {
            change(putPlan(plans, plan));
            onDay(dayOf(plan.date));
          }}
          onDelete={plans.includes(editing) ? () => change(dropPlan(plans, editing.id)) : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

// 덩어리마다 나타나게 Screen 안에 바로 편다
function dealList(props: Props) {
  const { deals, dropped, isDone, isMade, coverOf, leftOf, skippedOf, connected, onOpenDeal, onOpenIncome, add } = props;
  const offers = deals.filter((deal) => deal.stage === '제안');
  // 오늘, 내일, 지난 것, 그 뒤의 순서
  const waiting = offers.filter((deal) => !isDone(deal.id)).sort((a, b) => dayRank(a.replyIn) - dayRank(b.replyIn));
  const pay = waitingPay(deals);
  const late = latePay(deals);
  const making = deals.filter((deal) => deal.stage === '제작');
  const untilOf = ({ replyIn, replyAt }: Deal) =>
    replyIn === undefined ? '기한 모름' : replyIn < 0 ? `기한이 ${-replyIn}일 지났어요` : `${dayWord(replyIn)}${replyAt ? ` ${replyAt}` : ''}까지`;
  const makingSub = (deal: Deal) => {
    const post = deal.postIn === undefined ? '올릴 날 모름' : deal.postIn < 0 ? `올릴 날이 ${-deal.postIn}일 지났어요` : `${dayWord(deal.postIn)} 올리기`;
    const when = deal.draftIn === undefined || deal.draftSent ? post : `${dayWord(deal.draftIn)} 초안, ${post}`;
    const left = leftOf(deal.id);
    const skipped = skippedOf(deal.id);
    if (isMade(deal.id)) return `${when}, 완성본이 있어요${skipped > 0 ? `, ${keptText(skipped)}` : ''}`;
    if (left === null) return `${when}, ${deal.work}`;
    return `${when}, ${left > 0 ? `${countWord(left)} 가지 남음` : keptText(skipped)}`;
  };
  const groups: [string, Deal[]][] = [
    ['답을 기다리는 중', offers.filter((deal) => isDone(deal.id))],
    ['방문할 곳', deals.filter((deal) => deal.stage === '방문')],
    ['입금을 기다리는 중', deals.filter((deal) => deal.stage === '게시').sort((a, b) => lateDays(b) - lateDays(a))],
    ['끝난 협찬', deals.filter((deal) => deal.stage === '정산')],
    ['안 하기로 한 협찬', dropped],
  ];
  return (
    <>
      {pay.length + late.length > 0 && (
        <Press card style={styles.pay} onPress={onOpenIncome} accessibilityRole="button">
          <View style={styles.fill}>
            <Text style={kit.strong}>받을 돈</Text>
            {late.length > 0 && <Text style={kit.sub}>{`늦은 입금 ${late.length}건`}</Text>}
          </View>
          <MarkedText style={styles.payText}>{pay.length > 0 ? `*${feeText(sumOf(pay))}*` : '금액 모름'}</MarkedText>
          <ChevronRight size={22} color={colors.text} />
        </Press>
      )}

      {(waiting.length > 0 || (!connected && CAN_CONNECT)) && <Section>{waiting.length > 0 ? `답할 제안 ${waiting.length}` : '답할 제안'}</Section>}
      {waiting.map((deal) => (
        <Row
          key={deal.id}
          left={<RowIcon icon={iconOf(deal.source)} />}
          title={deal.brand}
          sub={`${[untilOf(deal), deal.asks.length > 0 && `물어볼 것 ${deal.asks.length}개`].filter(Boolean).join(', ')}\n${deal.source}`}
          right={feeOf(deal)}
          onPress={() => onOpenDeal(deal.id)}
        />
      ))}
      {!connected && CAN_CONNECT && <Connect onPress={add.onConnect} />}

      {making.length > 0 && <Section>{`만드는 중 ${making.length}`}</Section>}
      {making.map((deal) => {
        const cover = coverOf(deal.id);
        return (
          <Row
            key={deal.id}
            left={cover ? <Pic cover={cover} style={styles.cover} /> : <Slot style={styles.cover} />}
            title={deal.brand}
            sub={makingSub(deal)}
            right={feeOf(deal)}
            onPress={() => onOpenDeal(deal.id)}
          />
        );
      })}

      {groups.map(
        ([title, group]) =>
          group.length > 0 && (
            <View key={title}>
              <Section>{title}</Section>
              {group.map((deal) => (
                <Row
                  key={deal.id}
                  title={deal.brand}
                  sub={deal.dropped ?? (deal.stage === '제안' ? '답장을 보냈어요' : deal.due)}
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

export default function DealsScreen(props: Props) {
  const { deals, dropped, isDone, day, onDay, onAdd, add } = props;
  const empty = deals.length === 0 && dropped.length === 0;
  const toReply = deals.filter((deal) => deal.stage === '제안' && !isDone(deal.id)).length;
  const headline = () => {
    if (day) return undefined;
    if (empty) return '받은 제안을\n모아 둘까요?';
    if (toReply > 0) return `답장할 제안이\n${countWord(toReply)} 개 있어요`;
    return dropped.length === 0 && deals.some(({ stage }) => stage === '제안') ? '답장을 모두\n보냈어요' : '답장할 제안이\n없어요';
  };
  return (
    <Screen
      name="협찬"
      action={
        <Pressable style={[hitArea, styles.plus]} onPress={onAdd} accessibilityRole="button" accessibilityLabel="협찬 추가">
          <Plus size={26} color={colors.text} />
        </Pressable>
      }
      headline={headline()}
      above={
        <View style={styles.tabs} accessibilityRole="tablist">
          {([['목록', LayoutList, false], ['달력', CalendarDays, true]] as const).map(([name, Icon, value]) => {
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
      {day ? <Calendar {...props} day={day} /> : !empty ? dealList(props) : (
        <View style={styles.ways}>
          {CAN_CONNECT && <Connect onPress={add.onConnect} />}
          <AddWays {...add} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', minHeight: size.hit, padding: space.xs, marginBottom: space.lg, ...hand.button, backgroundColor: colors.raised },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, ...hand.small },
  tabOn: { backgroundColor: colors.text },
  pay: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: size.hit },
  payText: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.title, lineHeight: 28 },
  ways: { marginTop: space.md },
  plus: { marginRight: -space.md },
  cover: { width: 52, height: 68 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, marginVertical: space.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md, marginBottom: space.sm },
});
