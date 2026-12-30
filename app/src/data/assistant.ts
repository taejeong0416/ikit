import type { ReelSummary } from '../editor/store';
import { dayTitle } from './calendar';
import { parseFound, textOr, textsOf, type Found } from './deals';
import { dealIdOf, isPasted, namedIn, postOf, wantedKind, type Line, type Mood, type Reply, type Subject } from './dialogs';
import { dateFrom, isThisMonth, sumOf, waitingPay, type Deal } from './example';
import { farMetrics, numbersOf, shownBasis, usualOf, type Metric, type Posted } from './insights';
import { dayKey, type Plan } from './plans';
import { askRelay } from './relay';
import type { Shoot } from './shoot';
import { loadShelf, REPLY_KINDS, type ReplyKind, type Said } from './sources';
import { docsOf, loadWiki, meFor, nameOf, usedOf, type Me, type Need } from './wiki';

// 비서가 보고 답하는 자료
export type Desk = {
  deals: Deal[];
  // 답장했는지
  isDone: (dealId: string) => boolean;
  // 보낸 답장
  sentOf?: (dealId: string) => string | null;
  posts: Posted[];
  plans: Plan[];
  shoots: Shoot[];
  reels: ReelSummary[];
};

// 지금 이야기하는 릴스는 이와 따로 보낸다
const MAX_POSTS = 10;
const HISTORY_TURNS = 6;
// 앞에서 붙여 넣은 긴 글은 앞부분만 다시 보낸다
const HISTORY_CHARS = 300;
// 서버는 64KB까지 받는다
const MAX_BYTES = 48 * 1024;
// 여러 번 받은 글은 최근 것이 담긴 뒷부분만 보낸다
const ORIGINAL_CHARS = 2000;
const SENT_CHARS = 500;
// 하고 있는 협찬은 앞의 것만 조건까지 보내고, 끝난 협찬은 최근 것만 보낸다
const FULL_DEALS = 5;
// 넘칠 때도 앞선 대화보다 먼저 남기는 협찬
const LEAST_DEALS = 3;
const OPEN_DEALS = 28;
const CLOSED_DEALS = 5;
const MAX_SHOOTS = 5;
const MAX_PLANS = 30;
const METRICS: Metric[] = ['views', 'kept', 'watch', 'saves', 'shares'];
const MOODS: Mood[] = ['smile', 'write', 'think', 'idea', 'happy', 'worry'];

function dealInfo(deal: Deal, done: boolean, now: Date) {
  const on = (offset?: number) => (offset === undefined ? undefined : dayKey(dateFrom(offset, now)));
  const { brand, stage, amount, work, source, replyAt, asks, facts, reelGuide } = deal;
  return {
    brand,
    stage,
    amount,
    work,
    source,
    replyOn: on(deal.replyIn),
    replyAt,
    postOn: on(deal.postIn),
    draftOn: on(deal.draftIn),
    draftSent: deal.draftSent || undefined,
    postedOn: on(deal.postedIn),
    visitOn: on(deal.visitIn),
    payOn: on(deal.payIn),
    asks,
    facts,
    ...reelGuide,
    // 답장을 보냈는지
    done,
    // 완성본을 만들었는지. 올렸는지는 stage로 안다
    made: deal.made || undefined,
    // 안 하기로 한 이유
    dropped: deal.dropped,
  };
}

function shortInfo(deal: Deal, now: Date) {
  const { brand, stage, amount, work, dropped, facts } = deal;
  const next = stage === '제안' ? deal.replyIn : stage === '방문' ? deal.visitIn : stage === '제작' ? deal.postIn : deal.payIn;
  const on = next === undefined ? undefined : dayKey(dateFrom(next, now));
  return { brand, stage: dropped === undefined ? stage : undefined, amount, work, on, dropped, facts: dropped === undefined ? undefined : facts.slice(0, 4) };
}

// 끝났거나 안 하기로 한 협찬은 최근 것만 짧게 보낸다. 제안을 볼 때는 안 하기로 한 것을 먼저 고른다
function dealsInfo({ deals, isDone }: Desk, request: string, now: Date) {
  const isClosed = ({ dropped, stage }: Deal) => dropped !== undefined || stage === '정산';
  const open = deals.filter((one) => !isClosed(one));
  const named = namedIn(request, open);
  const closed = deals.filter(isClosed);
  const ordered = isPasted(request) ? [...closed.filter(({ dropped }) => dropped !== undefined), ...closed.filter(({ dropped }) => dropped === undefined)] : closed;
  const first = [...named, ...open.filter((one) => !named.includes(one))].slice(0, OPEN_DEALS);
  return [
    ...first.map((one, i) => (i < FULL_DEALS ? dealInfo(one, isDone(one.id), now) : shortInfo(one, now))),
    ...ordered.slice(0, CLOSED_DEALS).map((one) => shortInfo(one, now)),
  ];
}

const postInfo = (post: Posted, posts: Posted[]) => ({
  id: post.id,
  name: post.name,
  postedOn: dayKey(new Date(post.at)),
  seconds: post.seconds,
  basis: shownBasis(post, posts),
  ...numbersOf(post, posts),
  usual: Object.fromEntries(METRICS.map((metric) => [metric, usualOf(metric, post, posts) ?? undefined])),
  far: farMetrics(post, posts),
});

function historyOf(lines: Line[]) {
  const turns: { me: string; reply: string }[] = [];
  lines.forEach((line, i) => {
    const before = lines[i - 1];
    if ('reply' in line && before && 'me' in before) turns.push({ me: before.me.slice(0, HISTORY_CHARS), reply: line.reply.say });
  });
  return turns.slice(-HISTORY_TURNS);
}

// 이어서 고칠 답장, 대본, 협찬
function lastOf(lines: Line[]) {
  const line = lines.findLast((one) => 'reply' in one && (one.reply.draft ?? one.reply.script ?? one.reply.deal));
  if (!line || !('reply' in line)) return null;
  const { draft, script, deal } = line.reply;
  return { draft, script, deal };
}

const REPLY = /답장|답변|회신|디엠|DM|메일/i;
const CHANGE = /줘|주세요|바꿔|고쳐|빼|넣|더 |짧게|길게|말투/;
const DEAL = /협찬|제안|브랜드|원고료|단가|광고|기준|거절|수락/;
const REEL = /주제|대본|릴스|영상|장면|찍/;

// 쓸 답장의 종류. 답장을 부탁하지 않았으면 null이다
function replyKind(subject: Subject, lines: Line[], request: string, deal: Deal | undefined): ReplyKind | null {
  const pasted = isPasted(request);
  const wanted = pasted ? null : wantedKind(request);
  const last = lines.findLast((one) => 'reply' in one && (one.reply.draft ?? one.reply.script ?? one.reply.deal));
  const draft = last && 'reply' in last && last.reply.draft !== undefined ? last.reply : null;
  const asks = pasted ? subject.kind === 'deal' : REPLY.test(request) || (draft ? wanted !== null || CHANGE.test(request) : subject.kind === 'deal' && wanted !== null);
  if (!asks) return null;
  if (wanted) return wanted;
  if (draft?.kind) return draft.kind;
  if (deal?.stage === '게시' || deal?.stage === '정산') return '입금 확인';
  return deal?.stage === '제안' && deal.asks.length === 0 ? '수락' : '문의';
}

// 부탁에 필요한 문서만 고른다
export function needOf(desk: Desk, subject: Subject, lines: Line[], request: string, docs: string[]): Need {
  const last = lastOf(lines);
  const deal = desk.deals.find(({ id }) => id === dealIdOf(subject));
  const kind = replyKind(subject, lines, request, deal);
  const named = docs.filter((name) => request.includes(name));
  const brands = [deal?.brand, last?.deal?.brand, ...namedIn(request, desk.deals).map(({ brand }) => brand), ...named].flatMap((name) => name ?? []);
  const aboutDeal = subject.kind === 'deal' || subject.kind === 'paste' || isPasted(request) || DEAL.test(request) || last?.deal !== undefined;
  return {
    kind,
    brands: [...new Set(brands)].slice(0, 2),
    rules: aboutDeal,
    refs: kind === null && !aboutDeal && (subject.kind === 'plan' || REEL.test(request) || last?.script !== undefined),
  };
}

export function assistantInput(desk: Desk, subject: Subject, lines: Line[], request: string, now = new Date(), me?: Me) {
  const { deals, isDone, sentOf, posts, plans, shoots, reels } = desk;
  const deal = deals.find(({ id }) => id === dealIdOf(subject));
  const post = postOf(subject, posts);
  const left = deals.filter(({ dropped }) => dropped === undefined);
  const input = {
    request,
    today: `${dayKey(now)}, ${dayTitle(now)}`,
    about: deal
      ? {
          deal: {
            ...dealInfo(deal, isDone(deal.id), now),
            ...deal.guide,
            original: deal.original?.slice(-ORIGINAL_CHARS),
            sent: sentOf?.(deal.id)?.slice(0, SENT_CHARS),
          },
          // 이 협찬의 브랜드가 다시 보낸 글을 받는 대화인지
          again: subject.kind === 'paste' || undefined,
        }
      : subject.kind === 'paste'
        ? { paste: true }
        : post && { post: postInfo(post, posts) },
    deals: dealsInfo(desk, request, now),
    more: 0,
    // 협찬을 다 보내지 않아 합계는 앱이 셈한다. 만 원
    owed: sumOf(waitingPay(left)),
    paidThisMonth: sumOf(left.filter((one) => one.stage === '정산' && isThisMonth(one, now))),
    // 지난 일정은 보내지 않는다
    plans: plans.filter(({ date }) => date >= dayKey(now)).slice(0, MAX_PLANS).map(({ title, date, time, kind }) => ({ title, date, time, kind })),
    posts: posts.slice(0, MAX_POSTS).map((one) => postInfo(one, posts)),
    works: [
      ...shoots.slice(0, MAX_SHOOTS).map(({ name, scenes, media }) => ({ name, step: '촬영', lines: scenes.map(({ line }) => line), clips: media.length })),
      ...reels.slice(0, 10).map(({ name }) => ({ name, step: '편집' })),
    ],
    last: lastOf(lines),
    history: historyOf(lines),
    me,
  };
  // 넘치면 뒤의 협찬부터 빼고, 그래도 넘치면 오래된 대화를 뺀다
  while (bytesOf(input) > MAX_BYTES && input.history.length + input.deals.length > 0) {
    if (input.deals.length > LEAST_DEALS || input.history.length === 0) input.deals.pop();
    else input.history.shift();
  }
  return { ...input, more: deals.length - input.deals.length };
}
// 한글 한 글자는 3바이트다
const bytesOf = (value: object) => JSON.stringify(value).replace(/[^\x00-\x7f]/g, '...').length;

const objects = (value: unknown) =>
  Array.isArray(value) ? (value.filter((one) => typeof one === 'object' && one !== null) as Record<string, unknown>[]) : [];

// 답을 읽을 때 견줄 것
type Asked = { request?: string; deals?: Deal[]; me?: Me };

const ABOUTS: Said['about'][] = ['fact', 'rule', 'ref'];
const ONCE = /오늘은|오늘만|이번만|이번엔|이번에는|이번 건|이번 거/;
// 크리에이터가 쓴 말만 남긴다. 받은 글을 붙여 넣었으면 그 안의 말일 수 있어 모두 버린다
function parseSaid(value: unknown, request: string): Said[] | undefined {
  if (isPasted(request)) return undefined;
  const squash = (text: string) => text.replace(/\s/g, '');
  const said = objects(value).flatMap((one): Said[] => {
    const about = ABOUTS.find((name) => name === one.about);
    const quote = textOr(one.text);
    if (!about || !quote) return [];
    // 옮겨 적다가 바뀌었으면 말 전체를 원본으로 둔다
    const text = squash(request).includes(squash(quote)) ? quote : request;
    return ONCE.test(text) ? [] : [{ type: 'said', about, text, link: about === 'ref' ? (request.match(/https?:\/\/\S+/)?.[0] ?? null) : null }];
  });
  return said.length > 0 ? said.slice(0, 3) : undefined;
}

const LIKE = ['금액이 안 맞아요', '조건이 부담돼요', '나와 안 맞는 브랜드예요'];
// 같은 브랜드이거나 AI가 비슷하다고 한 제안을 안 하기로 한 이유. 글은 앱이 아는 사실로만 쓴다
function beforeOf(deal: Found, like: unknown, deals: Deal[]) {
  const dropped = deals.filter((one) => one.dropped !== undefined);
  const same = dropped.find(({ brand }) => brand === deal.brand);
  const near = dropped.find((one) => one.brand === like && LIKE.includes(one.dropped!));
  // 금액 때문에 안 했는데 이번이 더 많으면 비슷하지 않다
  const cheap = near?.dropped !== LIKE[0] || near.amount === null || deal.amount === null || deal.amount <= near.amount;
  if (same) return `전에도 안 하기로 한 브랜드예요. 이유: ${same.dropped}`;
  return near && cheap ? `전에 안 한 ${near.brand} 제안과 비슷해요. 이유: ${near.dropped}` : undefined;
}

export function parseReply(value: unknown, subject?: Subject, { request = '', deals = [], me }: Asked = {}): Reply | null {
  const answer = value as Record<string, unknown> | null;
  const say = textOr(answer?.say);
  if (!answer || !say) return null;
  const script = answer.script as Record<string, unknown> | undefined;
  const topics = objects(answer.topics).flatMap((one) => {
    const title = textOr(one.title);
    return title ? [{ title, note: textOr(one.note) ?? '', like: textOr(one.like) ?? undefined }] : [];
  });
  const rows = objects(answer.rows).flatMap((one) => {
    const name = textOr(one.name);
    return name ? [{ name, note: textOr(one.note) ?? '', value: textOr(one.value) ?? undefined }] : [];
  });
  const scenes = objects(script?.scenes).flatMap((one) => {
    const line = textOr(one.line);
    if (!line) return [];
    const seconds = typeof one.seconds === 'number' && one.seconds >= 1 ? Math.min(60, Math.round(one.seconds)) : 3;
    return [{ title: textOr(one.title) ?? line, seconds, guide: textOr(one.guide) ?? '원하는 대로', line }];
  });
  const draft = textOr(answer.draft) ?? undefined;
  // 지금 이야기하는 협찬
  const known = subject && deals.find(({ id }) => id === dealIdOf(subject));
  // 이미 넣은 협찬의 답장에는 협찬 카드를 붙이지 않는다
  const deal = draft && subject?.kind === 'deal' ? undefined : (parseFound(answer.deal, known) ?? undefined);
  const [against, gone] = [textsOf(answer.against), textsOf(answer.gone)];
  return {
    mood: MOODS.find((mood) => mood === answer.mood) ?? 'smile',
    say,
    draft,
    topics: topics.length > 0 ? topics : undefined,
    script: scenes.length > 0 ? { topic: textOr(script?.topic) ?? scenes[0].title, scenes } : undefined,
    rows: rows.length > 0 ? rows : undefined,
    deal,
    against: deal && against.length > 0 ? against : undefined,
    gone: deal && gone.length > 0 ? gone : undefined,
    before: deal && beforeOf(deal, answer.like, deals),
    kind: draft === undefined ? undefined : REPLY_KINDS.find((kind) => kind === answer.kind),
    used: usedOf(me, answer.used),
    // 다시 온 글을 받는 대화에서 하는 말은 브랜드의 말이다
    said: deal || (subject?.kind === 'paste' && subject.id) ? undefined : parseSaid(answer.said, request),
    next: textsOf(answer.next).slice(0, 3),
  };
}

export function askAssistant(desk: Desk, subject: Subject, lines: Line[], request: string) {
  const wiki = loadWiki();
  const names = docsOf(wiki).flatMap((doc) => (doc.startsWith('brand:') ? [nameOf(doc)] : []));
  const need = needOf(desk, subject, lines, request, names);
  const me = meFor(wiki, loadShelf().list, need);
  const asked = { request, deals: desk.deals, me };
  return askRelay('assistant', assistantInput(desk, subject, lines, request, new Date(), me), (value) => {
    const reply = parseReply(value, subject, asked);
    return reply && reply.draft !== undefined && !reply.kind ? { ...reply, kind: REPLY_KINDS.find((kind) => kind === need.kind) } : reply;
  });
}
