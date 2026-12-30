import { File, Paths } from 'expo-file-system';

import { dateFrom, dayFrom, type Deal, type Stage } from './example';
import { dayKey, dayOf } from './plans';

// 붙여 넣은 글에서 AI가 찾은 협찬. 날짜는 2026-12-24, 시각은 18:00 모양이고 글에 없으면 null이다
export type Found = {
  brand: string;
  short: string;
  stage: Stage;
  // 만 원
  amount: number | null;
  // 돈 없이 제품이나 서비스만 받는지
  product: boolean;
  // 모르면 비어 있다
  work: string;
  source: string | null;
  replyOn: string | null;
  replyAt: string | null;
  postOn: string | null;
  visitOn: string | null;
  payOn: string | null;
  asks: string[];
  facts: string[];
  phrases: string[];
  banned: string[];
  scenes: string[];
};
// 직접 넣은 협찬. sent는 보낸 답장, dropped는 안 하기로 한 이유, made는 완성본을 만들었는지다
export type SavedDeal = Found & { id: string; original: string; sent: string | null; dropped: string | null; made: boolean };

const NO_WORK = '할 일을 아직 몰라요';
export const STAGES: Stage[] = ['제안', '방문', '제작', '게시', '정산'];

export const textOr = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);
export const textsOf = (value: unknown) => (Array.isArray(value) ? value.flatMap((one) => textOr(one) ?? []) : []);
// 2월 30일처럼 없는 날짜는 버린다
const dateOr = (value: unknown) => {
  const text = textOr(value);
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) && dayKey(dayOf(text)) === text ? text : null;
};
const timeOr = (value: unknown) => {
  const text = textOr(value);
  return text && /^([01]\d|2[0-3]):[0-5]\d$/.test(text) ? text : null;
};

// 직접 적는 협찬에서 단계마다 묻는 날짜
export const DATE_OF: Record<Stage, { key: 'replyOn' | 'visitOn' | 'postOn' | 'payOn'; label: string }> = {
  제안: { key: 'replyOn', label: '답장할 날' },
  방문: { key: 'visitOn', label: '방문할 날' },
  제작: { key: 'postOn', label: '올릴 날' },
  게시: { key: 'payOn', label: '입금받을 날' },
  정산: { key: 'payOn', label: '입금된 날' },
};
export const newDeal = (id: string): SavedDeal => ({
  id,
  brand: '',
  short: '',
  stage: '제안',
  amount: null,
  product: false,
  work: '',
  source: '직접 적음',
  replyOn: null,
  replyAt: null,
  postOn: null,
  visitOn: null,
  payOn: null,
  asks: [],
  facts: [],
  phrases: [],
  banned: [],
  scenes: [],
  original: '',
  sent: null,
  dropped: null,
  made: false,
});
// 적은 글을 다듬는다. 이름을 바꾸지 않았으면 달력에 적는 짧은 이름을 그대로 둔다
export const tidyDeal = (draft: SavedDeal, before: SavedDeal): SavedDeal => {
  const brand = draft.brand.trim();
  return {
    ...draft,
    brand,
    short: brand === before.brand ? before.short : brand,
    work: draft.work.trim(),
    product: draft.amount === null && draft.product,
    replyAt: draft.replyOn === before.replyOn ? before.replyAt : null,
  };
};

export function parseFound(value: unknown): Found | null {
  const deal = value as Partial<Record<keyof Found, unknown>> | null | undefined;
  const brand = textOr(deal?.brand);
  const stage = STAGES.find((one) => one === deal?.stage);
  if (!deal || !brand || !stage) return null;
  const amount = typeof deal.amount === 'number' && deal.amount > 0 ? deal.amount : null;
  return {
    brand,
    short: textOr(deal.short) ?? brand,
    stage,
    amount,
    product: amount === null && deal.product === true,
    work: textOr(deal.work) ?? '',
    source: textOr(deal.source),
    replyOn: dateOr(deal.replyOn),
    replyAt: timeOr(deal.replyAt),
    postOn: dateOr(deal.postOn),
    visitOn: dateOr(deal.visitOn),
    payOn: dateOr(deal.payOn),
    asks: textsOf(deal.asks),
    facts: textsOf(deal.facts),
    phrases: textsOf(deal.phrases),
    banned: textsOf(deal.banned),
    scenes: textsOf(deal.scenes),
  };
}

// 서머타임으로 하루가 23시간이어도 날짜 수가 맞게 반올림한다
const daysTo = (key: string | null, now: Date) =>
  key === null ? undefined : Math.round((dayOf(key).getTime() - dateFrom(0, now).getTime()) / 86400000);

function dueOf({ stage, replyAt }: Found, days: Pick<Deal, 'replyIn' | 'postIn' | 'visitIn' | 'payIn'>, now: Date) {
  const on = (offset: number) => (offset === 0 ? '오늘' : offset === 1 ? '내일' : dayFrom(offset, now));
  const { replyIn, postIn, visitIn, payIn } = days;
  if (stage === '제안') return replyIn === undefined ? '답장 기한이 안 적혀 있어요' : `${on(replyIn)}${replyAt ? ` ${replyAt}` : ''}까지 답장`;
  if (stage === '방문') return visitIn === undefined ? '방문일을 아직 몰라요' : `${on(visitIn)} 방문`;
  if (stage === '제작') return postIn === undefined ? '게시일을 아직 몰라요' : `${on(postIn)}까지 게시`;
  if (stage === '게시') return payIn === undefined ? '입금일을 아직 몰라요' : `${on(payIn)} 입금 예정`;
  return payIn === undefined ? '입금됐어요' : `${on(payIn)} 입금`;
}

// 화면에서 쓰는 협찬으로 바꾼다. 날짜는 오늘부터 며칠 뒤인지로 센다
export function toDeal(saved: Found & Partial<SavedDeal>, now = new Date()): Deal {
  const days = {
    replyIn: daysTo(saved.replyOn, now),
    postIn: daysTo(saved.postOn, now),
    visitIn: daysTo(saved.visitOn, now),
    payIn: daysTo(saved.payOn, now),
  };
  const { id = '', brand, short, stage, amount, product, work, source, replyAt, asks, facts, original } = saved;
  const { phrases, banned, scenes } = saved;
  return {
    id,
    brand,
    short,
    stage,
    amount,
    feeUnknown: amount === null && !product,
    work: work || NO_WORK,
    source: source ?? '직접 넣음',
    due: dueOf(saved, days, now),
    ...days,
    replyAt: replyAt ?? undefined,
    asks,
    facts,
    original,
    reelGuide: stage === '제작' ? { phrases, banned, scenes } : undefined,
    own: true,
    dropped: saved.dropped ?? undefined,
  };
}

const NO_ANSWER = '답이 없어요';
// 안 하기로 한 이유. 답이 없는 것은 답장을 보낸 뒤에만 고른다
export const dropReasons = (sent: boolean) => [
  '금액이 안 맞아요',
  '일정이 안 맞아요',
  '조건이 부담돼요',
  '나와 안 맞는 브랜드예요',
  ...(sent ? [NO_ANSWER] : []),
  '다른 이유예요',
];

const WORKS = ['릴스', '피드', '스토리', '쇼츠', '틱톡', '블로그', '라이브'];
const worksOf = ({ work }: Deal) => WORKS.filter((name) => work.includes(name));
const lastDay = ({ payIn, postIn }: Deal) => payIn ?? postIn ?? -Infinity;

// 하기로 한 협찬 가운데 만들 것이 겹치고 금액을 아는 것. 예시와 직접 넣은 협찬은 섞지 않는다
export function pastPay(deal: Deal, deals: Deal[]): Deal[] {
  const works = worksOf(deal);
  return deals
    .filter((one) => one.id !== deal.id && one.own === deal.own && one.stage !== '제안' && one.amount !== null)
    .filter((one) => worksOf(one).some((name) => works.includes(name)))
    .sort((a, b) => lastDay(b) - lastDay(a))
    .slice(0, 3);
}

// 다음 단계로 옮기는 버튼. 답장을 보내기 전의 제안에는 쓰지 않는다
export const NEXT_STEP: Partial<Record<Stage, { label: string; stage: Stage }>> = {
  제안: { label: '하기로 했어요', stage: '제작' },
  방문: { label: '방문했어요', stage: '제작' },
  제작: { label: '게시했어요', stage: '게시' },
  게시: { label: '입금됐어요', stage: '정산' },
};
export const moveOn = (deal: SavedDeal, now = new Date()): SavedDeal => {
  const stage = NEXT_STEP[deal.stage]?.stage ?? deal.stage;
  // 입금일은 실제로 들어온 날로 적는다
  return { ...deal, stage, payOn: stage === '정산' ? dayKey(now) : deal.payOn };
};

const FILE_NAME = 'deals.json';
const NEXT_NAME = 'deals-next.json';
const dealFile = (name: string) => new File(Paths.document, name);

export function parseSaved(text: string): SavedDeal[] {
  try {
    return (JSON.parse(text) as SavedDeal[]).flatMap((one) => {
      const found = parseFound(one);
      return found && textOr(one.id) ? [{ ...found, id: one.id, original: textOr(one.original) ?? '', sent: textOr(one.sent), dropped: textOr(one.dropped), made: one.made === true }] : [];
    });
  } catch {
    return [];
  }
}

export function listSaved(): SavedDeal[] {
  const file = [FILE_NAME, NEXT_NAME].map(dealFile).find((one) => one.exists);
  return file ? parseSaved(file.textSync()) : [];
}

export function saveDeals(deals: SavedDeal[]) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = dealFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(deals));
  const current = dealFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}
