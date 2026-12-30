import type { Found } from './deals';
import { feeOf, lateDays, POSTS, type Deal } from './example';
import { bestOf, noteOf, readPost, type Posted } from './insights';
import type { Scene } from './shoot';
import type { ReplyKind, Said } from './sources';

export type Mood = 'smile' | 'write' | 'think' | 'idea' | 'happy' | 'worry' | 'sleep';
export type Subject = { kind: 'deal'; id: string } | { kind: 'plan'; reelId?: string } | { kind: 'free' } | { kind: 'paste'; id?: string };
// 이야기하는 협찬. 붙여 넣는 대화에 id가 있으면 그 협찬의 브랜드가 다시 보낸 글을 받는다
export const dealIdOf = (subject: Subject) => (subject.kind === 'deal' || subject.kind === 'paste' ? subject.id : undefined);
export type Script = { topic: string; scenes: Scene[] };
// like는 본보기로 삼은 릴스의 id
export type Topic = { title: string; note: string; like?: string };
export type Row = { name: string; note: string; value?: string };

export type Reply = {
  mood: Mood;
  say: string;
  draft?: string;
  // 고치기 전에 AI가 쓴 답장
  wrote?: string;
  // 답장의 종류
  kind?: ReplyKind;
  // AI가 참고했다고 적어 보낸 줄
  used?: string[];
  topics?: Topic[];
  script?: Script;
  // 여러 건을 한 줄씩 나눈 답
  rows?: Row[];
  // 붙여 넣은 글에서 찾은 협찬
  deal?: Found;
  // 붙여 넣은 협찬이 내 기준과 다른 점
  against?: string[];
  // 다시 온 글로 바뀌거나 없어진 앞 조건
  gone?: string[];
  // 비슷한 제안을 안 하기로 한 적이 있는지
  before?: string;
  // 크리에이터가 말한 오래갈 사실과 기준
  said?: Said[];
  // 그 말을 넣어 둔 원본의 id
  noted?: string[];
  // 이어서 할 수 있는 말
  next: string[];
};
// auto는 화면을 열면서 앱이 대신 부탁한 말이라 보여 주지 않는다
export type Line = { me: string; auto?: boolean } | { reply: Reply };

// 협찬 하나를 여러 번 나눠 설명했으면 그 말을 모두 원문으로 남긴다
export function originalOf(lines: Line[], at: number) {
  const said: string[] = [];
  for (let i = at; i > 0; i -= 2) {
    const [before, line] = [lines[i - 1], lines[i]];
    if (!('reply' in line) || !line.reply.deal || !('me' in before)) break;
    said.unshift(before.me);
  }
  return said.join('\n');
}

// 답장 하나를 쓰고 고친 과정. ai는 AI가 처음 쓴 답장이고 asked는 고쳐 달라고 한 말이다
export type Letter = { ai: string; asked: string[]; kind: ReplyKind; dealId: string | null; brand: string; short: string };

// 길거나 브랜드가 쓰는 인사와 높임말이 있는 글은 받은 글을 붙여 넣은 것으로 본다. "안녕하세요 빼 줘"처럼 짧은 부탁은 아니다
export const isPasted = (text: string) => text.length > 200 || (text.length > 40 && /안녕하세요|안녕하십니까|크리에이터님|작가님|담당자입니다|드립니다|드려요|드리고|부탁드/.test(text));

// 말에 이름이 나온 협찬
export const namedIn = (text: string, deals: Deal[]) =>
  deals.filter(({ brand, short }) => text.includes(brand) || (short.length > 1 && text.includes(short)));

// 예시 협찬과 예시 릴스의 대화에서는 배우지 않는다
export function isExampleTalk(subject: Subject, deals: Deal[]) {
  if (dealIdOf(subject)) return !deals.find(({ id }) => id === dealIdOf(subject))?.own;
  return subject.kind === 'plan' && POSTS.some(({ id }) => id === subject.reelId);
}

const WANTS: [ReplyKind, RegExp][] = [
  ['거절', /거절|사양|안 할래|안 할게|안 하기로|안 하려|안 하고 싶|못 할|못 하/],
  ['입금 확인', /입금|정산|돈이? ?(아직|안) /],
  ['협의', /협의|조율|조정|올려 달|올려달|깎|더 받|단가|금액을/],
  ['수락', /수락|할래|할게|하겠다|하기로|진행하|좋다고/],
  ['문의', /물어|문의|여쭤|질문/],
];
// 부탁에 적힌 답장의 종류. 적혀 있지 않으면 null이다
export const wantedKind = (text: string) => WANTS.find(([, words]) => words.test(text))?.[0] ?? null;

// 마지막 답장을 처음 쓴 때까지 거슬러 올라간다. 예시 협찬의 답장이면 null이다
export function letterOf(lines: Line[], subject: Subject, deals: Deal[]): Letter | null {
  const asked: string[] = [];
  let kind: ReplyKind | undefined;
  let first: { reply: Reply; request: string } | null = null;
  for (let i = lines.length - 1; i > 0; i -= 1) {
    const [before, line] = [lines[i - 1], lines[i]];
    if (!('reply' in line) || line.reply.draft === undefined || !('me' in before)) continue;
    const { reply } = line;
    if (first) {
      // 새 글을 붙여 넣었거나 다른 종류를 부탁했으면 거기서 새로 쓴 답장이다
      const wanted = wantedKind(first.request);
      if (isPasted(first.request) || (wanted && wanted !== reply.kind)) break;
      asked.unshift(first.request);
    }
    kind ??= reply.kind;
    first = { reply, request: before.me };
  }
  if (!first) return null;
  const letter = { ai: first.reply.wrote ?? first.reply.draft!, asked, kind: kind ?? wantedKind(first.request) ?? '문의' };
  const to = (deal: Deal) => (deal.own ? { ...letter, dealId: deal.id, brand: deal.brand, short: deal.short } : null);
  if (dealIdOf(subject)) {
    const deal = deals.find(({ id }) => id === dealIdOf(subject));
    return deal ? to(deal) : null;
  }
  // 협찬을 고르지 않은 대화에서는 붙여 넣은 협찬이나 이름을 말한 협찬에 보내는 답장으로 본다
  for (const line of lines.toReversed()) {
    const found = 'reply' in line ? line.reply.deal : undefined;
    const deal = 'me' in line ? namedIn(line.me, deals)[0] : found && deals.find(({ own, brand }) => own && brand === found.brand);
    if (deal) return to(deal);
    if (found) return { ...letter, dealId: null, brand: found.brand, short: found.short };
  }
  return { ...letter, dealId: null, brand: '', short: '' };
}

export const WHY = '왜 이런 결과가 나왔어?';
export const WRITE_SCRIPT = '이 협찬 영상의 대본을 써 줘';
export const DECLINE = '이 제안을 거절하는 답장을 써 줘';
// 돈이 늦거나 입금일을 모를 때 브랜드에 보낼 글을 부탁하는 말
export const askPay = (deal: Deal) =>
  lateDays(deal) > 0 ? '협찬비가 아직 안 들어왔어. 브랜드에 보낼 입금 확인 글을 써 줘' : '협찬비가 언제 들어오는지 브랜드에 묻는 글을 써 줘';
export const chooseTopic = (title: string) => `"${title}" 주제로 대본 써 줘`;

// 첫 장면을 바꿔 다시 만들 릴스인지
export function canRemake(id: string, posts: Posted[]) {
  const post = posts.find((one) => one.id === id);
  return post !== undefined && readPost(post, posts).weakStart;
}

// 대화를 열 때 비서가 먼저 하는 말이나 앱이 대신 부탁하는 말
export function opening(subject: Subject, posts: Posted[]): Line {
  if (subject.kind === 'deal') return { me: '이 제안에 보낼 답장을 써 줘', auto: true };
  if (subject.kind === 'plan') {
    if (!subject.reelId) return { me: '찍을 만한 주제를 골라 줘', auto: true };
    if (canRemake(subject.reelId, posts)) return { me: '이 릴스를 다시 찍게 첫 장면을 바꾼 대본을 써 줘', auto: true };
    return { me: '이 릴스에 이어서 찍을 만한 주제를 골라 줘', auto: true };
  }
  if (subject.kind === 'paste' && subject.id) {
    return { reply: { mood: 'write', say: '브랜드가 다시 보낸 글을 붙여 넣어 주세요. 이 협찬에서 바뀌는 것만 찾아 줄게요.', next: [] } };
  }
  if (subject.kind === 'paste') {
    return {
      reply: { mood: 'write', say: '받은 제안이나 하고 있는 협찬의 글을 붙여 넣어 주세요. 조건과 마감을 정리해 줄게요.', next: [] },
    };
  }
  return { reply: { mood: 'smile', say: '무엇을 도와줄까요?', next: ['주제 골라 줘'] } };
}

// 지금 이야기하는 릴스. 고른 릴스가 없으면 가장 잘된 릴스다
export const postOf = (subject: Subject, posts: Posted[]) =>
  subject.kind === 'plan' ? (posts.find(({ id }) => id === (subject.reelId ?? bestOf(posts)?.post.id)) ?? null) : null;

export function refOf(subject: Subject, deals: Deal[], posts: Posted[]): { title: string; note: string } | null {
  const post = postOf(subject, posts);
  if (post) return { title: post.name, note: noteOf(post, posts) };
  const deal = deals.find(({ id }) => id === dealIdOf(subject));
  return deal ? { title: deal.brand, note: `${feeOf(deal)}, ${deal.work}` } : null;
}

// 한 줄이 한 장면이다. 늘린 줄은 새 장면이 된다
export function editScript(script: Script, text: string): Script {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line !== '');
  return {
    ...script,
    scenes: lines.map((line, i) => {
      const old = script.scenes[i];
      return old ? { ...old, line } : { title: line, seconds: 3, guide: '원하는 대로', line };
    }),
  };
}
