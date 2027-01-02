import { File, Paths } from 'expo-file-system';

import { formatDay } from '../editor/timeline';
import { dateFrom, dayFrom, isFree, isVideo, lateDays, type Deal, type Stage } from './example';
import { dayKey, dayOf } from './plans';
import { feeText } from './tax';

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
  // 브랜드에 초안을 보낼 날
  draftOn: string | null;
  visitOn: string | null;
  payOn: string | null;
  asks: string[];
  facts: string[];
  phrases: string[];
  banned: string[];
  scenes: string[];
};
// 직접 넣은 협찬. sent는 보낸 답장, dropped는 안 하기로 한 이유, made는 완성본을 만들었는지다
export type SavedDeal = Found & {
  id: string;
  original: string;
  sent: string | null;
  // 답장하고 브랜드의 답을 기다리는지. 앱 밖에서 답장했으면 sent가 비어 있다
  answered: boolean;
  dropped: string | null;
  made: boolean;
  draftSent: boolean;
  // "올렸어요"를 누른 날
  postedOn: string | null;
  // 붙여 넣은 글이 내 협찬 기준과 다른 점
  against: string[];
};
// 새로 넣은 협찬의 처음 상태
export const FRESH = { sent: null, answered: false, dropped: null, made: false, draftSent: false, postedOn: null, against: [] as string[] };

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
type DateField = { key: 'replyOn' | 'visitOn' | 'postOn' | 'draftOn' | 'payOn'; label: string };
const POST: DateField = { key: 'postOn', label: '올릴 날' };
const DRAFT: DateField = { key: 'draftOn', label: '초안 보낼 날' };
const PAY: DateField = { key: 'payOn', label: '입금받을 날' };
export const DATE_OF: Record<Stage, DateField> = {
  제안: { key: 'replyOn', label: '답장할 날' },
  방문: { key: 'visitOn', label: '방문할 날' },
  제작: POST,
  게시: PAY,
  정산: { key: 'payOn', label: '입금된 날' },
};
const MORE_DATES: Partial<Record<Stage, DateField[]>> = { 방문: [DRAFT, POST, PAY], 제작: [DRAFT, PAY] };
// 협찬을 적는 창에 두는 날짜. 돈을 받지 않으면 입금일을 묻지 않는다
export const datesOf = ({ stage, amount, product }: Pick<Found, 'stage' | 'amount' | 'product'>): DateField[] =>
  [DATE_OF[stage], ...(MORE_DATES[stage] ?? [])].filter(({ key }) => key !== 'payOn' || amount !== null || !product);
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
  draftOn: null,
  visitOn: null,
  payOn: null,
  asks: [],
  facts: [],
  phrases: [],
  banned: [],
  scenes: [],
  original: '',
  ...FRESH,
});
// 적은 글을 다듬는다. 이름을 바꾸지 않았으면 달력에 적는 짧은 이름을 그대로 둔다
export const tidyDeal = (draft: SavedDeal, before: SavedDeal, now = new Date()): SavedDeal => {
  const brand = draft.brand.trim();
  return {
    ...draft,
    brand,
    short: brand === before.brand ? before.short : brand,
    work: draft.work.trim(),
    product: draft.amount === null && draft.product,
    replyAt: draft.replyOn === before.replyOn ? before.replyAt : null,
    draftSent: draft.draftOn === before.draftOn && before.draftSent,
    // 창에서 단계를 옮겨도 "올렸어요"를 누른 것과 같게 둔다
    postedOn: draft.stage !== '게시' && draft.stage !== '정산' ? null : (before.postedOn ?? (before.stage === '제작' ? dayKey(now) : null)),
  };
};

// known은 이미 아는 협찬이다. 다시 온 글에는 브랜드 이름이 없을 때가 많다
export function parseFound(value: unknown, known?: Pick<Deal, 'brand' | 'stage'>): Found | null {
  const deal = value as Partial<Record<keyof Found, unknown>> | null | undefined;
  const brand = textOr(deal?.brand) ?? known?.brand;
  const stage = STAGES.find((one) => one === deal?.stage) ?? known?.stage;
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
    draftOn: dateOr(deal.draftOn),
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

function dueOf({ stage, replyAt, amount, product }: Found, days: Pick<Deal, 'replyIn' | 'postIn' | 'visitIn' | 'payIn'>, now: Date) {
  const free = amount === null && product;
  const on = (offset: number) => (offset === 0 ? '오늘' : offset === 1 ? '내일' : dayFrom(offset, now));
  const { replyIn, postIn, visitIn, payIn } = days;
  if (stage === '제안' && replyIn !== undefined && replyIn < 0) return `답장 기한이 ${-replyIn}일 지났어요`;
  if (stage === '제작' && postIn !== undefined && postIn < 0) return `올릴 날이 ${-postIn}일 지났어요`;
  if (stage === '제안') return replyIn === undefined ? '답장 기한이 안 적혀 있어요' : `${on(replyIn)}${replyAt ? ` ${replyAt}` : ''}까지 답장`;
  if (stage === '방문') return visitIn === undefined ? '방문일을 아직 몰라요' : `${on(visitIn)} 방문`;
  if (stage === '제작') return postIn === undefined ? '올릴 날을 아직 몰라요' : `${on(postIn)}까지 올리기`;
  if (free) return stage === '게시' ? '올렸어요' : '끝난 협찬이에요';
  const late = lateDays({ stage, payIn, amount, feeUnknown: true });
  if (late > 0) return `입금이 ${late}일 늦었어요`;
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
    draftIn: daysTo(saved.draftOn, now),
    postedIn: daysTo(saved.postedOn ?? null, now),
  };
  const { id = '', brand, short, stage, amount, product, work, source, replyAt, asks, facts, original } = saved;
  const { phrases, banned, scenes, against = [] } = saved;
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
    reelGuide: stage === '방문' || stage === '제작' ? { phrases, banned, scenes } : undefined,
    guide: { phrases, banned, scenes },
    against: against.length > 0 ? against : undefined,
    draftSent: saved.draftSent ?? false,
    made: saved.made ?? false,
    own: true,
    dropped: saved.dropped ?? undefined,
  };
}

const NO_ANSWER = '답이 없어요';
// 안 하기로 한 이유. 답이 없는 것은 답장을 보낸 뒤에만 고르고, 하기로 한 협찬은 엎어진 이유를 고른다
export const dropReasons = (sent: boolean, agreed = false) =>
  agreed
    ? ['브랜드가 취소했어요', '조건이 바뀌었어요', '일정이 안 맞아요', '연락이 끊겼어요', '다른 이유예요']
    : [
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

// 하기로 한 협찬 가운데 만들 것이 겹치고 금액을 아는 것. 만들 것을 모르면 최근 것이다. 예시와 직접 넣은 협찬은 섞지 않는다
export function pastPay(deal: Deal, deals: Deal[]): Deal[] {
  const works = worksOf(deal);
  return deals
    .filter((one) => one.id !== deal.id && one.own === deal.own && one.stage !== '제안' && one.dropped === undefined && one.amount !== null)
    .filter((one) => works.length === 0 || worksOf(one).some((name) => works.includes(name)))
    .sort((a, b) => lastDay(b) - lastDay(a))
    .slice(0, 3);
}
// 금액을 정한 협찬의 시기와 만든 것. 아직 오지 않은 날은 적지 않는다
export function pastText(deal: Deal, now = new Date()) {
  const offset = deal.payIn ?? deal.postedIn ?? deal.postIn;
  if (offset === undefined) return deal.work;
  if (offset > 0) return `진행 중, ${deal.work}`;
  const day = dateFrom(offset, now);
  return `${day.getFullYear() === now.getFullYear() ? '' : `${day.getFullYear()}년 `}${day.getMonth() + 1}월, ${deal.work}`;
}

// 다음 단계로 옮기는 버튼의 이름
export const nextLabel = (deal: Deal): string =>
  deal.stage === '제안'
    ? '하기로 했어요'
    : deal.stage === '방문'
      ? '방문했어요'
      : deal.stage === '제작'
        ? '올렸어요'
        : isFree(deal)
          ? '끝난 협찬으로 옮기기'
          : '입금됐어요';
export function moveOn(deal: SavedDeal, now = new Date()): SavedDeal {
  const today = dayKey(now);
  const free = deal.amount === null && deal.product;
  if (deal.stage === '제안') return { ...deal, stage: deal.visitOn !== null && deal.visitOn >= today ? '방문' : '제작' };
  if (deal.stage === '방문') return { ...deal, stage: '제작' };
  // 받을 돈이 없으면 올리는 것으로 끝난다
  if (deal.stage === '제작') return { ...deal, stage: free ? '정산' : '게시', postedOn: today };
  // 입금일은 실제로 들어온 날로 적는다
  if (deal.stage === '게시') return { ...deal, stage: '정산', payOn: free ? deal.payOn : today };
  return deal;
}
// 올릴 준비 화면에서 올렸다고 답했을 때. 방문한 것을 따로 누르지 않았어도 올린 것으로 둔다
export const markPosted = (deal: SavedDeal, now = new Date()) => moveOn({ ...deal, stage: '제작' }, now);

export type Act = 'reply' | 'answered' | 'next' | 'again' | 'edit' | 'script' | 'shoot' | 'publish' | 'draft' | 'payday' | 'askPay' | 'drop';
export type Acts = { main?: Act; side?: Act; more: Act[] };
// 예시 협찬에서도 할 수 있는 일
const FOR_ALL: Act[] = ['reply', 'edit', 'script', 'shoot', 'publish'];

// 상세 화면의 버튼. 단계마다 가장 할 만한 일 하나만 크게 두고 나머지는 작게 둔다
export function actsOf(deal: Deal, has: { replied: boolean; reel: boolean; shoot: boolean; finished: boolean }): Acts {
  const pick = (): Acts => {
    const { stage } = deal;
    if (stage === '제안') {
      return has.replied
        ? { main: 'next', side: 'drop', more: ['again', 'reply'] }
        : { main: 'reply', side: 'drop', more: ['answered', 'next', 'again'] };
    }
    if (stage === '정산') return { more: [] };
    if (stage === '게시') {
      if (isFree(deal)) return { main: 'next', more: [] };
      if (lateDays(deal) > 0) return { main: 'askPay', side: 'next', more: ['payday', 'again', 'drop'] };
      return deal.payIn === undefined
        ? { main: 'next', side: 'payday', more: ['askPay', 'again', 'drop'] }
        : { main: 'next', more: ['payday', 'again', 'drop'] };
    }
    const draft: Act[] = deal.draftIn !== undefined && !deal.draftSent ? ['draft'] : [];
    if (stage === '방문') return { main: 'next', more: [has.reel ? 'edit' : has.shoot ? 'shoot' : 'script', ...draft, 'again', 'drop'] };
    if (has.finished && has.reel) {
      return draft.length > 0
        ? { main: 'draft', side: 'edit', more: ['publish', 'next', 'again', 'drop'] }
        : { main: 'publish', side: 'next', more: ['edit', 'again', 'drop'] };
    }
    if (has.reel) return { main: 'edit', side: 'next', more: [...draft, 'again', 'drop'] };
    if (has.shoot) return { main: 'shoot', side: 'next', more: [...draft, 'again', 'drop'] };
    if (has.finished || !isVideo(deal)) {
      return draft.length > 0 ? { main: 'draft', side: 'next', more: ['edit', 'again', 'drop'] } : { main: 'next', more: ['edit', 'again', 'drop'] };
    }
    return { main: 'edit', side: 'next', more: ['script', ...draft, 'again', 'drop'] };
  };
  const acts = pick();
  if (deal.own) return acts;
  const [main, ...more] = [acts.main, acts.side, ...acts.more].filter((one) => one !== undefined && FOR_ALL.includes(one)) as Act[];
  return { main, more };
}

const squeeze = (text: string) => text.replace(/\s/g, '');
const without = (list: string[], gone: string[]) => list.filter((one) => !gone.some((two) => squeeze(two) === squeeze(one)));
const union = (list: string[], more: string[]) => [...list, ...without(more, list)];
export const isSameBrand = (a: string, b: string) => {
  const [x, y] = [a, b].map((one) => squeeze(one).toLowerCase());
  return x.includes(y) || y.includes(x);
};

// 브랜드가 다시 보낸 글에서 찾은 것. gone은 새 글로 바뀌거나 없어진 앞 조건이다
export type Again = { found: Found; text: string; gone?: string[]; against?: string[] };
const DATES = ['replyOn', 'visitOn', 'draftOn', 'postOn', 'payOn'] as const;

// 다시 온 글에 적힌 것만 고친다. 글에 없는 조건은 앞의 것을 지킨다
export function mergeDeal(deal: SavedDeal, { found, text, gone = [], against = [] }: Again, now = new Date()): SavedDeal {
  const next: SavedDeal = {
    ...deal,
    amount: found.amount ?? (found.product ? null : deal.amount),
    product: found.amount === null && (found.product || deal.product),
    work: found.work || deal.work,
    replyAt: found.replyAt ?? (found.replyOn === null || found.replyOn === deal.replyOn ? deal.replyAt : null),
    ...Object.fromEntries(DATES.map((key) => [key, found[key] ?? deal[key]])),
    original: deal.original.endsWith(text) ? deal.original : [deal.original, text].filter((one) => one !== '').join('\n\n다시 온 글\n'),
  };
  // 앞 금액이나 앞 날짜가 적힌 조건은 새 값과 어긋나므로 뺀다
  const old = [
    ...(deal.amount !== null && deal.amount !== next.amount ? [`${deal.amount}만`] : []),
    ...DATES.flatMap((key) => {
      const day = deal[key];
      return day !== null && !DATES.some((one) => next[one] === day) ? [formatDay(dayOf(day))] : [];
    }),
  ].map((one) => new RegExp(`(?<!\\d)${one}`));
  const isOld = (one: string) => old.some((value) => value.test(one));
  const keep = (list: string[]) => without(list, gone).filter((one) => !isOld(one));
  return {
    ...next,
    facts: union(keep(deal.facts), found.facts),
    phrases: union(without(deal.phrases, gone), found.phrases),
    banned: union(without(deal.banned, gone), found.banned),
    scenes: union(without(deal.scenes, gone), found.scenes),
    against: against.length > 0 ? against : keep(deal.against),
    // 답을 듣지 못한 것만 남는다
    asks: deal.stage === '제안' ? found.asks : deal.asks,
    // 브랜드가 답했으므로 이제 내가 답할 차례다
    answered: deal.stage !== '제안' && deal.answered,
    draftSent: deal.draftSent && next.draftOn === deal.draftOn,
    // 만드는 중에 방문할 날이 새로 생겼으면 방문부터 한다
    stage: deal.stage === '제작' && next.visitOn !== deal.visitOn && next.visitOn! >= dayKey(now) ? '방문' : deal.stage,
  };
}

const rulesOf = ({ facts, phrases, banned, scenes }: Pick<SavedDeal, 'facts' | 'phrases' | 'banned' | 'scenes'>) => [
  ...facts,
  ...scenes,
  ...phrases.map((text) => `"${text}" 넣기`),
  ...banned.map((text) => `"${text}" 쓰지 않기`),
];
// 화면에 적는 조건. 꼭 넣을 것과 쓰지 않을 것이 조건에 이미 적혀 있으면 되풀이하지 않는다
export function conditionsOf({ facts, guide }: Deal) {
  const fresh = (list: string[] = []) => list.filter((one) => !facts.some((fact) => squeeze(fact).includes(squeeze(one))));
  return rulesOf({ facts, phrases: fresh(guide?.phrases), banned: fresh(guide?.banned), scenes: fresh(guide?.scenes) });
}

const UNKNOWN = '아직 몰라요';
const DATE_NAMES = { replyOn: '답장', visitOn: '방문', draftOn: '초안', postOn: '올리기', payOn: '입금' };
export type Changes = { rows: { name: string; from: string; to: string }[]; added: string[]; gone: string[]; heard: string[] };

// 반영하기 전에 보여 줄 달라지는 점
export function changesOf(before: SavedDeal, after: SavedDeal): Changes {
  const fee = ({ amount, product }: SavedDeal) => (amount !== null ? feeText(amount) : product ? '제품 제공' : UNKNOWN);
  const dayText = (deal: SavedDeal, key: (typeof DATES)[number]) => {
    const day = deal[key];
    return day === null ? UNKNOWN : `${formatDay(dayOf(day))}${key === 'replyOn' && deal.replyAt ? ` ${deal.replyAt}` : ''}`;
  };
  const turn = (deal: SavedDeal) => (deal.stage === '제안' ? (deal.answered ? '답을 기다리는 중' : '답할 제안') : deal.stage === '방문' ? '방문할 곳' : '만드는 중');
  const rows = [
    { name: '금액', from: fee(before), to: fee(after) },
    { name: '할 일', from: before.work || UNKNOWN, to: after.work || UNKNOWN },
    ...DATES.map((key) => ({ name: DATE_NAMES[key], from: dayText(before, key), to: dayText(after, key) })),
    { name: '단계', from: turn(before), to: turn(after) },
  ].filter(({ from, to }) => from !== to);
  return {
    rows,
    added: without(rulesOf(after), rulesOf(before)),
    gone: without(rulesOf(before), rulesOf(after)),
    heard: without(before.asks, after.asks),
  };
}

const FILE_NAME = 'deals.json';
const NEXT_NAME = 'deals-next.json';
const dealFile = (name: string) => new File(Paths.document, name);

export function parseSaved(text: string): SavedDeal[] {
  try {
    return (JSON.parse(text) as SavedDeal[]).flatMap((one) => {
      const found = parseFound(one);
      if (!found || !textOr(one.id)) return [];
      const sent = textOr(one.sent);
      return [
        {
          ...found,
          id: one.id,
          original: textOr(one.original) ?? '',
          sent,
          // 이 칸이 없던 때에는 보낸 답장이 있으면 기다리는 것이었다
          answered: typeof one.answered === 'boolean' ? one.answered : sent !== null,
          dropped: textOr(one.dropped),
          made: one.made === true,
          draftSent: one.draftSent === true,
          postedOn: dateOr(one.postedOn),
          against: textsOf(one.against),
        },
      ];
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
