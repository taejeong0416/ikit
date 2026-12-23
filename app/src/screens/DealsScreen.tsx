import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, ClipboardPaste, LayoutGrid, ListChecks } from 'lucide-react-native';

import Button from '../components/Button';
import { Body, kit, Pic, Row, Screen, Section, Slot } from '../components/kit';
import { MarkedText, Ring } from '../components/Marker';
import { dealEvents, eventsOn, monthCells, type DealEvent, type EventKind } from '../data/calendar';
import { dateFrom, DEALS, feeOf, sumOf, waitingPay, type Deal } from '../data/example';
import { countWord } from '../data/suggestions';
import { colors, fonts, fontSize, hand, hitArea, size, space } from '../theme';

type Props = {
  example: boolean;
  isDone: (dealId: string) => boolean;
  // 편집을 시작한 릴스의 표지와 남은 조건
  coverOf: (dealId: string) => string | undefined;
  leftOf: (dealId: string) => number | null;
  onOpenDeal: (dealId: string) => void;
  onEditDeal: (dealId: string) => void;
  onOpenIncome: () => void;
  onPaste: () => void;
};

const WEEKDAYS = [...'일월화수목금토'];

const dayWord = (offset: number) =>
  offset === 0 ? '오늘' : offset === 1 ? '내일' : `${WEEKDAYS[dateFrom(offset).getDay()]}요일`;

function Calendar({ isDone, onOpenDeal }: Pick<Props, 'isDone' | 'onOpenDeal'>) {
  const now = new Date();
  const [ahead, setAhead] = useState(0);
  const shown = new Date(now.getFullYear(), now.getMonth() + ahead, 1);
  const events = dealEvents(isDone, now);
  const soon = [0, 1].flatMap((offset) => eventsOn(events, dateFrom(offset, now)).map((event) => ({ event, offset })));
  const sub = ({ deal, kind }: DealEvent) => (kind === '답장' ? `${deal.replyAt}까지` : deal.work);

  return (
    <>
      <View style={styles.month}>
        <Pressable style={hitArea} onPress={() => setAhead(ahead - 1)} accessibilityRole="button" accessibilityLabel="이전 달">
          <ChevronLeft size={24} color={colors.text} />
        </Pressable>
        <Text style={styles.monthName}>{`${shown.getMonth() + 1}월`}</Text>
        <Pressable style={hitArea} onPress={() => setAhead(ahead + 1)} accessibilityRole="button" accessibilityLabel="다음 달">
          <ChevronRight size={24} color={colors.text} />
        </Pressable>
      </View>
      <View style={styles.calendar}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={[kit.sub, styles.cell, styles.weekday]}>
            {day}
          </Text>
        ))}
        {monthCells(shown.getFullYear(), shown.getMonth()).map((day, i) => {
          if (day === null) return <View key={i} style={styles.cell} />;
          const date = new Date(shown.getFullYear(), shown.getMonth(), day);
          const today = date.toDateString() === now.toDateString();
          const past = date < now && !today;
          const list = eventsOn(events, date);
          return (
            <Pressable
              key={i}
              style={styles.cell}
              onPress={() => onOpenDeal(list[0].deal.id)}
              disabled={list.length === 0}
              accessibilityRole={list.length > 0 ? 'button' : 'text'}
              accessibilityLabel={[`${day}일`, ...list.map(({ deal, kind }) => `${deal.short} ${kind}`)].join(', ')}
            >
              <View style={styles.day}>
                {today && <Ring />}
                <Text style={[kit.strong, past && styles.past]} maxFontSizeMultiplier={1.2}>
                  {day}
                </Text>
              </View>
              {list.map(({ deal, kind }) => (
                <View key={deal.id + kind} style={[styles.event, KINDS[kind]]}>
                  <Text
                    style={[styles.eventText, (kind === '답장' || kind === '게시') && styles.onDark]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1}
                  >
                    {deal.short}
                  </Text>
                </View>
              ))}
            </Pressable>
          );
        })}
      </View>
      <View style={styles.keys}>
        {[['답장', KINDS.답장] as const, ['게시', KINDS.게시] as const, ['방문, 입금', KINDS.방문] as const].map(([name, color]) => (
          <View key={name} style={styles.key}>
            <View style={[styles.dot, color]} />
            <Text style={kit.sub}>{name}</Text>
          </View>
        ))}
      </View>
      {soon.map(({ event, offset }) => (
        <Row
          key={event.deal.id + event.kind}
          left={<Text style={[kit.strong, styles.when]}>{dayWord(offset)}</Text>}
          title={`${event.deal.brand} ${event.kind}`}
          sub={sub(event)}
          onPress={() => onOpenDeal(event.deal.id)}
        />
      ))}
      {soon.length === 0 && <Text style={[kit.sub, styles.none]}>오늘과 내일은 일정이 없어요.</Text>}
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

export default function DealsScreen(props: Props) {
  const { example, isDone, onPaste } = props;
  const [calendar, setCalendar] = useState(false);
  const icon = (Icon: typeof ListChecks) => (
    <View style={styles.icon}>
      <Icon size={24} color={colors.text} />
    </View>
  );
  if (!example) {
    return (
      <Screen name="협찬" headline={'받은 제안을\n붙여 넣어 주세요'}>
        <View style={styles.box}>
          <ClipboardPaste size={24} color={colors.text} />
          <Button label="제안 붙여 넣기" onPress={onPaste} />
          <Text style={kit.sub}>DM, 메일, 체험단 링크 모두 돼요</Text>
        </View>
        <Row left={icon(ListChecks)} title="빠진 조건 찾기" sub="답장 전에 물어볼 것을 알려 줄게요" onPress={onPaste} />
        <Row left={icon(CalendarPlus)} title="하고 있는 협찬 넣기" sub="마감과 입금일을 달력에 적어 줄게요" onPress={onPaste} />
      </Screen>
    );
  }
  const toReply = DEALS.filter((deal) => deal.stage === '제안' && !isDone(deal.id)).length;
  return (
    <Screen
      name="협찬"
      headline={calendar ? undefined : toReply > 0 ? `답장할 제안이\n${countWord(toReply)} 개 있어요` : '답장을 모두\n보냈어요'}
      above={
        <View style={styles.tabs} accessibilityRole="tablist">
          {([['목록', LayoutGrid, false], ['달력', CalendarDays, true]] as const).map(([name, Icon, value]) => {
            const on = calendar === value;
            return (
              <Pressable
                key={name}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => setCalendar(value)}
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
      {calendar ? <Calendar {...props} /> : <List {...props} />}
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
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -space.md },
  monthName: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.title },
  calendar: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -space.md },
  cell: { width: `${100 / 7}%`, minHeight: 34, paddingHorizontal: 1, paddingBottom: space.xs },
  weekday: { minHeight: 0, textAlign: 'center' },
  day: { width: 32, height: 28, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  past: { color: colors.sub, fontFamily: fonts.regular },
  event: { height: 20, justifyContent: 'center', marginTop: 2, borderRadius: 6 },
  eventText: { color: colors.text, fontFamily: fonts.semibold, fontSize: 12, letterSpacing: -0.8, textAlign: 'center' },
  onDark: { color: colors.bg },
  keys: { flexDirection: 'row', gap: space.lg, marginVertical: space.xs },
  key: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 3 },
  when: { width: 44 },
  none: { marginTop: space.md },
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

const KINDS: Record<EventKind, { backgroundColor: string }> = {
  답장: { backgroundColor: colors.accent },
  게시: { backgroundColor: colors.text },
  방문: { backgroundColor: colors.raised },
  입금: { backgroundColor: colors.raised },
};
