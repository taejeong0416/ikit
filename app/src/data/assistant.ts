import type { ReelSummary } from '../editor/store';
import { dayTitle } from './calendar';
import { parseFound, textOr, textsOf } from './deals';
import { dealIdOf, postOf, type Line, type Mood, type Reply, type Subject } from './dialogs';
import { dateFrom, type Deal } from './example';
import { farMetrics, numbersOf, shownBasis, usualOf, type Metric, type Posted } from './insights';
import { dayKey, type Plan } from './plans';
import type { Keep } from './memory';
import { askRelay } from './relay';
import type { Shoot } from './shoot';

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
// 여러 번 받은 글은 최근 것이 담긴 뒷부분만 보낸다
const ORIGINAL_CHARS = 4000;
const SENT_CHARS = 1000;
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

export function assistantInput(desk: Desk, subject: Subject, lines: Line[], request: string, now = new Date()) {
  const { deals, isDone, sentOf, posts, plans, shoots, reels } = desk;
  const deal = deals.find(({ id }) => id === dealIdOf(subject));
  const post = postOf(subject, posts);
  return {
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
    deals: deals.map((one) => dealInfo(one, isDone(one.id), now)),
    // 지난 일정은 보내지 않는다
    plans: plans.filter(({ date }) => date >= dayKey(now)).map(({ title, date, time, kind }) => ({ title, date, time, kind })),
    posts: posts.slice(0, MAX_POSTS).map((one) => postInfo(one, posts)),
    works: [
      ...shoots.map(({ name, scenes, media }) => ({ name, step: '촬영', lines: scenes.map(({ line }) => line), clips: media.length })),
      ...reels.slice(0, 10).map(({ name }) => ({ name, step: '편집' })),
    ],
    last: lastOf(lines),
    history: historyOf(lines),
  };
}

const objects = (value: unknown) =>
  Array.isArray(value) ? (value.filter((one) => typeof one === 'object' && one !== null) as Record<string, unknown>[]) : [];

const KEEPS: Keep['kind'][] = ['fact', 'rule', 'ref'];
function parseKeep(value: unknown): Keep | undefined {
  const keep = value as Record<string, unknown> | null | undefined;
  const kind = KEEPS.find((one) => one === keep?.kind);
  const text = textOr(keep?.text)?.replace(/\s+/g, ' ');
  const link = textOr(keep?.link);
  return kind && text ? { kind, text, link: link && /^https?:\/\//.test(link) ? link : undefined } : undefined;
}

// known은 지금 이야기하는 협찬이다
export function parseReply(value: unknown, subject?: Subject, known?: Deal): Reply | null {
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
    keep: parseKeep(answer.keep),
    next: textsOf(answer.next).slice(0, 3),
  };
}

export const askAssistant = (desk: Desk, subject: Subject, lines: Line[], request: string) =>
  askRelay('assistant', assistantInput(desk, subject, lines, request), (value) =>
    parseReply(value, subject, desk.deals.find(({ id }) => id === dealIdOf(subject))),
  );
