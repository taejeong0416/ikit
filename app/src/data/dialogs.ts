import type { Found } from './deals';
import { feeOf, type Deal } from './example';
import { bestOf, noteOf, readPost, type Posted } from './insights';
import type { Keep } from './memory';
import type { Scene } from './shoot';

export type Mood = 'smile' | 'write' | 'think' | 'idea' | 'happy' | 'worry' | 'sleep';
export type Subject = { kind: 'deal'; id: string } | { kind: 'plan'; reelId?: string } | { kind: 'free' } | { kind: 'paste' };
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
  // 답장을 쓸 때 참고한 고친 글의 수
  used?: number;
  topics?: Topic[];
  script?: Script;
  // 여러 건을 한 줄씩 나눈 답
  rows?: Row[];
  // 붙여 넣은 글에서 찾은 협찬
  deal?: Found;
  // 붙여 넣은 협찬이 내 기준과 다른 점
  against?: string[];
  // 기억할지 묻는 것
  keep?: Keep;
  kept?: boolean;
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

export const WHY = '왜 이런 결과가 나왔어?';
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
  const deal = subject.kind === 'deal' ? deals.find(({ id }) => id === subject.id) : null;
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
