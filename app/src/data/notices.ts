import { dealEvents, kindName, type DealEvent, type EventKind } from './calendar';
import { dateFrom, feeOf, isFree, isVideo, postName, type Deal } from './example';
import { dayKey, dayOf, timeKey, type Plan } from './plans';

// 알림을 누르면 여는 곳
export type NoticeOpen = { kind: 'deal'; id: string } | { kind: 'day'; date: string } | { kind: 'home' };
// keys는 이 알림이 챙기는 일이다. 모두 끝나면 알림창에서도 치운다
export type Notice = { id: string; at: Date; title: string; body: string; open: NoticeOpen; keys: string[] };
// 묶기 전의 알림. name은 묶었을 때 적는 할 일이다
type Item = Omit<Notice, 'id' | 'keys'> & { name: string; key: string };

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

// 세 시간 전과 한 시간 전. 조용한 시간이면 앞이나 뒤로 옮긴다
function replyTimes(date: Date, replyAt: string) {
  const [hour, minute] = timeOf(replyAt);
  const early = at(date, 0, hour - 3, minute);
  const first = isQuiet(early) ? at(date, -1, 20) : early;
  if (hour < 9 || (hour === 9 && minute === 0)) return [first];
  const late = at(date, 0, hour - 1, minute);
  return [first, !isQuiet(late) ? late : hour < 12 ? at(date, 0, 9) : at(date, 0, 21, 30)];
}

// 토요일과 일요일이면 월요일로 옮긴다
const onWeekday = (date: Date) => at(date, [1, 0, 0, 0, 0, 0, 2][date.getDay()], 10);
const PAY_DAYS = [1, 4, 8, 15];

const withDeal = ({ id, short }: Deal, kind: EventKind | '입금일 확인', date: Date) => (when: Date, title: string, body = ''): Item => ({
  at: when,
  title,
  body,
  name: `${short} ${kind === '입금일 확인' ? kind : kindName(kind)}`,
  key: `${id} ${kind} ${dayKey(date)}`,
  open: { kind: 'deal', id },
});

function dealItems({ deal, kind, date }: DealEvent): Item[] {
  const { brand, short, stage, replyAt, amount, made } = deal;
  const item = withDeal(deal, kind, date);
  if (kind === '답장') {
    if (!replyAt) return [10, 18].map((hour) => item(at(date, 0, hour), `${short}에 오늘까지 답장해야 해요`));
    return replyTimes(date, replyAt).map((when) => item(when, `${short}에 ${isSameDay(when, date) ? '' : '내일 '}${replyAt}까지 답장해야 해요`));
  }
  if (kind === '초안') {
    return [
      item(at(date, -1, 19), `${short} 초안을 내일까지 보내야 해요`),
      item(at(date, 0, 10), `${short} 초안을 오늘까지 보내야 해요`),
    ];
  }
  if (kind === '게시') {
    const what = withParticle(postName(deal), '을', '를');
    if (made) {
      return [
        item(at(date, -1, 19), `내일은 만들어 둔 ${short} ${what} 올릴 날이에요`),
        ...[10, 18].map((hour) => item(at(date, 0, hour), `오늘은 만들어 둔 ${short} ${what} 올릴 날이에요`)),
      ];
    }
    return [
      item(at(date, -3, 19), `${short} ${what} 올릴 날이 사흘 남았어요`, isVideo(deal) ? '완성한 영상이 아직 없어요.' : ''),
      item(at(date, -1, 19), `${short} ${what} 내일까지 올려야 해요`),
      ...[10, 18].map((hour) => item(at(date, 0, hour), `${short} ${what} 오늘까지 올려야 해요`)),
    ];
  }
  if (kind === '방문') return [item(at(date, -1, 19), `내일 ${brand}에 가는 날이에요`), item(at(date, 0, 9), `오늘 ${brand}에 가는 날이에요`)];
  // 올리기 전이거나 이미 들어왔으면 묻지 않는다
  if (stage !== '게시') return [];
  const fee = withParticle(amount === null ? '협찬비' : feeOf(deal), '이', '가');
  return PAY_DAYS.map((days) => {
    const when = onWeekday(at(date, days, 10));
    const late = Math.round((at(when, 0, 0).getTime() - date.getTime()) / 86400000);
    return item(when, days === 1 ? `${short} ${fee} 들어왔나요?` : `${short} ${fee} 아직 안 들어왔나요?`, days === 1 ? '' : `입금 예정일이 ${late}일 지났어요.`);
  });
}

// 입금일을 모르는 채로 올렸으면 두 주 뒤에 한 번 묻는다
function noPayday(deal: Deal, now: Date): Item[] {
  const posted = deal.postedIn ?? deal.postIn;
  if (deal.stage !== '게시' || deal.payIn !== undefined || isFree(deal) || posted === undefined) return [];
  const date = dateFrom(posted, now);
  return [withDeal(deal, '입금일 확인', date)(at(date, 14, 10), `${deal.short} 입금일을 확인해 보세요`, '올린 지 두 주가 지났는데 입금일이 안 적혀 있어요.')];
}

// 지워졌거나 안 하기로 한 협찬에 묶은 일정은 알리지 않는다
function planItems({ id, title, date, time, dealId }: Plan, deals: Deal[]): Item[] {
  const deal = deals.find((one) => one.id === dealId);
  if (dealId !== null && !deal) return [];
  const day = dayOf(date);
  const [hour, minute] = time ? timeOf(time) : [];
  const when = hour === undefined ? at(day, 0, 9) : at(day, 0, hour - 1, minute);
  return [
    {
      at: when,
      title,
      body: time ? `${isSameDay(when, day) ? '오늘' : '내일'} ${time}` : '',
      name: title,
      key: `${id} ${date}`,
      open: deal?.own ? { kind: 'deal', id: deal.id } : { kind: 'day', date },
    },
  ];
}

function itemsOf(all: Deal[], plans: Plan[], isReplied: (dealId: string) => boolean, now: Date): Item[] {
  const deals = all.filter(({ dropped }) => dropped === undefined);
  const own = deals.filter((deal) => deal.own);
  return [
    ...dealEvents(own, isReplied, now).flatMap(dealItems),
    ...own.flatMap((deal) => noPayday(deal, now)),
    ...plans.flatMap((plan) => planItems(plan, deals)),
  ];
}

export const noticeId = (date: Date) => `${dayKey(date)} ${timeKey(date.getHours(), date.getMinutes())}`;

// 앞으로 울릴 알림을 가까운 것부터 모은다
export function noticesOf(deals: Deal[], plans: Plan[], isReplied: (dealId: string) => boolean, now = new Date()): Notice[] {
  const items = itemsOf(deals, plans, isReplied, now)
    .filter((item) => item.at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const times = [...new Set(items.map((item) => item.at.getTime()))].slice(0, MAX);
  return times.map((time) => {
    const same = items.filter((item) => item.at.getTime() === time);
    const [{ name, key, ...first }] = same;
    const id = noticeId(first.at);
    const keys = same.map((item) => item.key);
    if (same.length === 1) return { id, ...first, keys };
    const names = [...new Set(same.map((item) => item.name))].join(', ');
    return { id, at: first.at, title: `챙길 일이 ${same.length}개 있어요`, body: names, open: { kind: 'home' }, keys };
  });
}

// 아직 끝내지 않은 일. 이미 울린 알림을 남겨 둘지 정할 때 쓴다
export const openKeys = (deals: Deal[], plans: Plan[], isReplied: (dealId: string) => boolean, now = new Date()) => [
  ...new Set(itemsOf(deals, plans, isReplied, now).map(({ key }) => key)),
];

// 알림을 켤지 고른 것. 아직 묻지 않았으면 null이다
export type Choice = 'on' | 'off' | null;
export const toSchedule = (notices: Notice[], choice: Choice, granted: boolean) => (choice === 'on' && granted ? notices : []);
