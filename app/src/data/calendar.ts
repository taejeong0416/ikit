import { formatDay } from '../editor/timeline';
import { dateFrom, isFree, type Deal } from './example';
import { dayKey, type Plan, type PlanKind } from './plans';

export type EventKind = '답장' | '초안' | '게시' | '방문' | '입금';
// 화면에 적는 이름. 저장하는 값은 바꾸지 않는다
export const kindName = (kind: PlanKind) => (kind === '게시' ? '올리기' : kind);
export type DealEvent = { deal: Deal; kind: EventKind; date: Date };
// 협찬에서 온 일정이나 직접 추가한 일정
export type Entry = { event: DealEvent; plan?: undefined } | { plan: Plan; event?: undefined };

export const WEEKDAYS = [...'일월화수목금토'];
export const dayTitle = (date: Date) => `${formatDay(date)} ${WEEKDAYS[date.getDay()]}요일`;

// 그 달의 날짜. 첫 주에서 비는 칸은 null이다
export function monthCells(year: number, month: number): (number | null)[] {
  const blanks = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
}

// 보낸 답장과 초안, 올린 협찬의 올릴 날, 아직 하기로 하지 않은 협찬의 올릴 날과 입금은 달력에서 뺀다
// 완성본만 만들었으면 아직 올리지 않은 것이라 올릴 날을 남긴다. isReplied는 답장했는지다
export function dealEvents(deals: Deal[], isReplied: (dealId: string) => boolean, now = new Date()): DealEvent[] {
  return deals.flatMap((deal) => {
    const making = deal.stage === '방문' || deal.stage === '제작';
    const days: [EventKind, number | undefined][] = [
      ['답장', deal.stage === '제안' && !isReplied(deal.id) ? deal.replyIn : undefined],
      ['초안', making && !deal.draftSent ? deal.draftIn : undefined],
      ['게시', making ? deal.postIn : undefined],
      ['방문', deal.stage === '방문' ? deal.visitIn : undefined],
      ['입금', deal.stage === '제안' || isFree(deal) ? undefined : deal.payIn],
    ];
    return days.flatMap(([kind, offset]) => (offset === undefined ? [] : [{ deal, kind, date: dateFrom(offset, now) }]));
  });
}

export const eventsOn = (events: DealEvent[], date: Date) =>
  events.filter((event) => event.date.toDateString() === date.toDateString());

const timeOf = ({ event, plan }: Entry) => (plan ? plan.time : event.kind === '답장' ? event.deal.replyAt : null) ?? '24:00';

// 그날의 일정을 시간 순서로 모은다. 시간이 없는 일정은 뒤에 둔다
export const entriesOn = (events: DealEvent[], plans: Plan[], date: Date): Entry[] =>
  [
    ...eventsOn(events, date).map((event) => ({ event })),
    ...plans.filter((plan) => plan.date === dayKey(date)).map((plan) => ({ plan })),
  ].sort((a, b) => timeOf(a).localeCompare(timeOf(b)));

// 달을 옮길 때 고를 날짜. 이번 달이면 오늘이고 다른 달이면 1일이다
export const firstDay = (month: Date, now = new Date()) =>
  month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth()
    ? dateFrom(0, now)
    : new Date(month.getFullYear(), month.getMonth(), 1);

// 넘치면 마지막 줄을 나머지 개수에 내준다
export const fit = <T>(list: T[], lines: number) =>
  list.length <= lines ? { shown: list, more: 0 } : { shown: list.slice(0, lines - 1), more: list.length - lines + 1 };
