import { dateFrom, DEALS, type Deal } from './example';

export type EventKind = '답장' | '게시' | '방문' | '입금';
export type DealEvent = { deal: Deal; kind: EventKind; date: Date };

// 그 달의 날짜. 첫 주에서 비는 칸은 null이다
export function monthCells(year: number, month: number): (number | null)[] {
  const blanks = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(blanks).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
}

// 끝낸 답장과 게시는 달력에서 뺀다
export function dealEvents(isDone: (dealId: string) => boolean, now = new Date()): DealEvent[] {
  return DEALS.flatMap((deal) => {
    const days: [EventKind, number | undefined][] = [
      ['답장', isDone(deal.id) ? undefined : deal.replyIn],
      ['게시', isDone(deal.id) ? undefined : deal.postIn],
      ['방문', deal.visitIn],
      ['입금', deal.payIn],
    ];
    return days.flatMap(([kind, offset]) => (offset === undefined ? [] : [{ deal, kind, date: dateFrom(offset, now) }]));
  });
}

export const eventsOn = (events: DealEvent[], date: Date) =>
  events.filter((event) => event.date.toDateString() === date.toDateString());
