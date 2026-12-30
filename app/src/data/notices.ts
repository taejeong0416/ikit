import { dealEvents, type DealEvent } from './calendar';
import { feeOf, type Deal } from './example';
import { dayKey, dayOf, timeKey, type Plan } from './plans';

// 알림을 누르면 여는 곳
export type NoticeOpen = { kind: 'deal'; id: string } | { kind: 'day'; date: string } | { kind: 'home' };
export type Notice = { id: string; at: Date; title: string; body: string; open: NoticeOpen };
// 묶기 전의 알림. name은 묶었을 때 적는 이름이다
type Item = Omit<Notice, 'id'> & { name: string };

// 아이폰은 64개까지만 예약한다
const MAX = 50;

const at = (day: Date, offset: number, hour: number, minute = 0) =>
  new Date(day.getFullYear(), day.getMonth(), day.getDate() + offset, hour, minute);
const isQuiet = (date: Date) => date.getHours() >= 22 || date.getHours() < 9;
const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const timeOf = (text: string) => text.split(':').map(Number);

// 한글 낱말의 받침을 보고 조사를 고른다
const withParticle = (word: string, closed: string, open: string) =>
  word + ((word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0 ? closed : open);

function replyTime(date: Date, replyAt: string) {
  const [hour, minute] = timeOf(replyAt);
  const early = at(date, 0, hour - 3, minute);
  return isQuiet(early) ? at(date, -1, 20) : early;
}

function dealItems({ deal, kind, date }: DealEvent): Item[] {
  const { id, brand, short, stage, work, replyAt, amount, feeUnknown } = deal;
  const item = (when: Date, title: string): Item => ({ at: when, title, body: '', name: short, open: { kind: 'deal', id } });
  if (kind === '답장') {
    if (!replyAt) return [item(at(date, 0, 10), `${short}에 오늘까지 답장해야 해요`)];
    const when = replyTime(date, replyAt);
    return [item(when, `${short}에 ${isSameDay(when, date) ? '' : '내일 '}${replyAt}까지 답장해야 해요`)];
  }
  if (kind === '게시') {
    const what = withParticle(work.match(/릴스|피드|스토리/)?.[0] ?? '게시물', '을', '를');
    return [
      item(at(date, -1, 19), `${short} ${what} 내일까지 올려야 해요`),
      item(at(date, 0, 10), `${short} ${what} 오늘까지 올려야 해요`),
    ];
  }
  if (kind === '방문') return [item(at(date, -1, 19), `내일 ${brand}에 가는 날이에요`)];
  // 이미 들어왔거나 제품만 받으면 묻지 않는다
  if (stage === '정산' || (amount === null && !feeUnknown)) return [];
  return [item(at(date, 1, 10), `${short} ${withParticle(amount === null ? '협찬비' : feeOf(deal), '이', '가')} 들어왔나요?`)];
}

function planItem({ title, date, time }: Plan): Item {
  const day = dayOf(date);
  const [hour, minute] = time ? timeOf(time) : [];
  const when = hour === undefined ? at(day, 0, 9) : at(day, 0, hour - 1, minute);
  return { at: when, title, body: time ? `${isSameDay(when, day) ? '오늘' : '내일'} ${time}` : '', name: title, open: { kind: 'day', date } };
}

// 앞으로 울릴 알림을 가까운 것부터 모은다
export function noticesOf(deals: Deal[], plans: Plan[], isDone: (dealId: string) => boolean, now = new Date()): Notice[] {
  const items = [...dealEvents(deals.filter(({ own }) => own), isDone, now).flatMap(dealItems), ...plans.map(planItem)]
    .filter((item) => item.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const times = [...new Set(items.map((item) => item.at.getTime()))].slice(0, MAX);
  return times.map((time) => {
    const same = items.filter((item) => item.at.getTime() === time);
    const [{ name, ...first }] = same;
    const id = `${dayKey(first.at)} ${timeKey(first.at.getHours(), first.at.getMinutes())}`;
    if (same.length === 1) return { id, ...first };
    const names = [...new Set(same.map((item) => item.name))].join(', ');
    return { id, at: first.at, title: `챙길 일이 ${same.length}개 있어요`, body: names, open: { kind: 'home' } };
  });
}

// 알림을 켤지 고른 것. 아직 묻지 않았으면 null이다
export type Choice = 'on' | 'off' | null;
export const toSchedule = (notices: Notice[], choice: Choice, granted: boolean) => (choice === 'on' && granted ? notices : []);
