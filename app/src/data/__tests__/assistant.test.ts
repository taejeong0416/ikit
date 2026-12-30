import { assistantInput, parseReply, type Desk } from '../assistant';
import type { Line } from '../dialogs';
import { DEALS, POSTS } from '../example';
import { MEMORY_CHARS, memoryInput, parseMemory } from '../memory';
import type { Writing } from '../writings';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const now = new Date(2026, 11, 24, 9);
const plan = (date: string) => ({ id: date, title: '미용실', date, kind: null, time: null, dealId: null });
const desk: Desk = {
  deals: DEALS,
  isDone: (id) => id === 'greenday',
  posts: POSTS,
  plans: [plan('2026-12-23'), plan('2026-12-24')],
  shoots: [],
  reels: [],
};

test('협찬에서 연 대화에는 받은 글과 날짜를 함께 보낸다', () => {
  const input = assistantInput(desk, { kind: 'deal', id: 'monoroom' }, [], '답장 써 줘', now);
  expect(input.today).toBe('2026-12-24, 12월 24일 목요일');
  expect(input.about).toMatchObject({ deal: { brand: '모노룸 니트', replyOn: '2026-12-25', original: expect.stringContaining('80만 원'), done: false } });
  expect(input.deals[0]).toMatchObject({ brand: '그린데이 선케어', done: true });
  expect(input.plans).toHaveLength(1);
});

test('릴스에서 연 대화에는 평소 값과 견줄 성과를 보낸다', () => {
  const { about } = assistantInput(desk, { kind: 'plan', reelId: 'bare' }, [], '왜?', now);
  expect(about).toMatchObject({ post: { name: '아침 세안 릴스', kept: 39, usual: { kept: 58 }, basis: 'day2', far: ['kept'] } });
  expect(assistantInput({ ...desk, posts: [] }, { kind: 'plan' }, [], '주제', now).about).toBeNull();
});

test('릴스 300개를 받아도 최근 10개와 지금 이야기하는 릴스만 보낸다', () => {
  const posts = Array.from({ length: 300 }, (_, i) => ({ ...POSTS[i % POSTS.length], id: `r${i}`, ago: i + 2 }));
  const input = assistantInput({ ...desk, posts }, { kind: 'plan', reelId: 'r250' }, [], '왜?', now);
  const about = input.about as { post: { id: string; usual: object } };
  const ids = new Set([...input.posts.map(({ id }) => id), about.post.id]);
  expect(ids.size).toBe(11);
  expect(input.posts.map(({ id }) => id)).toEqual(posts.slice(0, 10).map(({ id }) => id));
  // 보내지 않은 릴스와도 견준 평소 값이다
  expect(about.post).toMatchObject({ id: 'r250', usual: { saves: expect.any(Number) } });
});

test('올린 날은 휴대폰의 날짜로 보낸다', () => {
  const post = { ...POSTS[0], at: new Date(2026, 11, 23, 0, 5).getTime() };
  expect(assistantInput({ ...desk, posts: [post] }, { kind: 'free' }, [], '정리', now).posts[0].postedOn).toBe('2026-12-23');
});

test('앞선 대화와 이어서 고칠 글을 보낸다', () => {
  const lines: Line[] = [
    { me: '가'.repeat(500) },
    { reply: { mood: 'write', say: '썼어요', draft: '초안', next: [] } },
    { me: '고마워' },
    { reply: { mood: 'happy', say: '네', next: [] } },
  ];
  const { history, last } = assistantInput(desk, { kind: 'free' }, lines, '더 짧게', now);
  expect(history.map(({ me, reply }) => [me.length, reply])).toEqual([[300, '썼어요'], [3, '네']]);
  expect(last).toMatchObject({ draft: '초안' });
});

test('자료를 다 담아도 서버가 받는 크기를 넘지 않는다', () => {
  const lines: Line[] = Array.from({ length: 12 }, () => [
    { me: '가'.repeat(3000) },
    { reply: { mood: 'smile' as const, say: '나'.repeat(200), next: [] } },
  ]).flat();
  // 여러 번 받은 글이 길게 쌓인 협찬
  const deals = DEALS.map((deal) => ({ ...deal, original: '글'.repeat(20000) }));
  const input = assistantInput({ ...desk, deals, sentOf: () => '답'.repeat(5000) }, { kind: 'deal', id: 'greenday' }, lines, '다'.repeat(3000), now);
  const long = '라'.repeat(MEMORY_CHARS);
  const memory = parseMemory(JSON.stringify({ tone: long, facts: long, rules: long, refs: Array(30).fill({ note: long }) }));
  const edited = Array.from({ length: 3 }, (_, i): Writing => ({ kind: 'reply', of: `${i}`, to: '브랜드', ai: '마'.repeat(3000), mine: '바'.repeat(3000), at: i }));
  const me = memoryInput(memory, 'assistant', edited);
  expect(Buffer.byteLength(JSON.stringify({ ...input, me }))).toBeLessThan(64 * 1024);
});

test('다시 온 글을 넣는 대화에는 그 협찬의 조건과 보낸 답장을 함께 보낸다', () => {
  const guide = { phrases: ['촉촉'], banned: ['완치'], scenes: [] };
  const deals = [{ ...DEALS[0], guide, draftIn: 2, postedIn: -1, made: true }];
  const about = (subject: Parameters<typeof assistantInput>[1]) => assistantInput({ ...desk, deals, sentOf: () => '안녕하세요' }, subject, [], '글', now).about;
  expect(about({ kind: 'paste', id: 'greenday' })).toMatchObject({ again: true, deal: { ...guide, draftOn: '2026-12-26', postedOn: '2026-12-23', made: true, sent: '안녕하세요' } });
  expect(about({ kind: 'deal', id: 'greenday' })).toMatchObject({ again: undefined });
  expect(about({ kind: 'paste' })).toEqual({ paste: true });
});

test('다시 온 글의 답에는 바뀐 앞 조건이 함께 오고, 브랜드를 안 적으면 그 협찬으로 읽는다', () => {
  const answer = { say: '금액이 바뀌었어요', next: [], deal: { amount: 60 }, gone: ['원고료 50만 원'] };
  const reply = parseReply(answer, { kind: 'paste', id: 'greenday' }, DEALS[0])!;
  expect(reply).toMatchObject({ deal: { brand: DEALS[0].brand, stage: '제안', amount: 60, postOn: null }, gone: ['원고료 50만 원'] });
  expect(parseReply({ ...answer, deal: undefined }, { kind: 'free' })!.gone).toBeUndefined();
});

test('안 하기로 한 이유를 함께 보낸다', () => {
  const deals = [{ ...DEALS[0], dropped: '금액이 안 맞아요' }, DEALS[1]];
  expect(assistantInput({ ...desk, deals }, { kind: 'free' }, [], '정리', now).deals.map(({ dropped }) => dropped)).toEqual(['금액이 안 맞아요', undefined]);
});

test('기억할 것은 종류와 글이 있을 때만 읽고, 기준과 다른 점은 협찬 카드가 있을 때만 읽는다', () => {
  const read = (more: object) => parseReply({ say: '네', next: [], ...more })!;
  expect(read({ keep: { kind: 'rule', text: ' 식품은\n안 받아요 ', link: '링크' } }).keep).toEqual({ kind: 'rule', text: '식품은 안 받아요', link: undefined });
  expect(read({ keep: { kind: 'ref', text: '첫 장면', link: 'https://a.b' } }).keep).toMatchObject({ link: 'https://a.b' });
  expect([read({ keep: { kind: '모름', text: '글' } }).keep, read({ keep: { kind: 'fact' } }).keep, read({}).keep]).toEqual([undefined, undefined, undefined]);
  expect(read({ against: ['35만 원이에요'] }).against).toBeUndefined();
  expect(read({ against: ['35만 원이에요'], deal: { brand: '소소리', stage: '제안' } }).against).toEqual(['35만 원이에요']);
});

test('이미 넣은 협찬의 답장에는 협찬 카드를 붙이지 않는다', () => {
  const both = { say: '네', next: [], draft: '안녕하세요', deal: { brand: '소소리', stage: '제안' }, against: ['35만 원이에요'] };
  expect(parseReply(both, { kind: 'deal', id: 'd1' })).toMatchObject({ draft: '안녕하세요', deal: undefined, against: undefined });
  expect(parseReply(both, { kind: 'free' })!.deal).toBeDefined();
  expect(parseReply({ ...both, draft: undefined }, { kind: 'deal', id: 'd1' })!.deal).toBeDefined();
});

test('답의 틀린 칸은 버리고 말이 없으면 받지 않는다', () => {
  expect(parseReply(null)).toBeNull();
  expect(parseReply({ mood: 'smile', next: [] })).toBeNull();
  expect(
    parseReply({
      mood: '화남',
      say: '골랐어요',
      topics: [{ title: '틴트', note: '짧게', like: 'tint' }, { note: '이름 없음' }],
      script: { topic: '틴트', scenes: [{ line: '발라요', seconds: 900 }, { title: '빈 장면' }] },
      deal: { brand: '소소리' },
      rows: [],
      next: ['가', '나', '다', '라'],
    }),
  ).toEqual({
    mood: 'smile',
    say: '골랐어요',
    draft: undefined,
    topics: [{ title: '틴트', note: '짧게', like: 'tint' }],
    script: { topic: '틴트', scenes: [{ title: '발라요', seconds: 60, guide: '원하는 대로', line: '발라요' }] },
    rows: undefined,
    deal: undefined,
    next: ['가', '나', '다'],
  });
});
