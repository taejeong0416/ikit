import { agoText, connectionFrom, coversOf, failureOf, messagesOf, metricsOf, myHourOf, onlineOf, postsOf, profileOf, type Answers } from '../instagram';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const now = new Date(2026, 11, 30, 12);
// Meta는 +0000으로 끝나는 UTC로 준다
const at = (daysAgo: number, hour = 9) => new Date(2026, 11, 30 - daysAgo, hour).toISOString().replace('.000Z', '+0000');
const metric = (name: string, value: unknown) => ({ name, period: 'lifetime', values: [{ value }], id: `1/insights/${name}/lifetime` });
const lifetime = {
  data: [metric('views', 42000), metric('reels_skip_rate', 29), metric('ig_reels_avg_watch_time', 12400), metric('saved', 340), metric('shares', 41)],
};
const reel = (id: string, daysAgo: number, over: object = {}) => ({
  id,
  caption: '요즘 매일 바르는 틴트',
  media_type: 'VIDEO',
  media_product_type: 'REELS',
  thumbnail_url: `https://example.com/${id}.jpg`,
  timestamp: at(daysAgo),
  ...over,
});
const profile = { id: '1', username: 'ikit.haru', name: '하루', followers_count: 32000, account_type: 'MEDIA_CREATOR' };

test('지표의 단위를 앱에 맞춘다', () => {
  expect(metricsOf(lifetime)).toEqual({ views: 4.2, kept: 71, watch: 12.4, saves: 340, shares: 41 });
  expect(metricsOf({ data: [{ name: 'saved', total_value: { value: 7 } }] }).saves).toBe(7);
});

test('없거나 모양이 다른 지표는 0이 아니라 비워 둔다', () => {
  const empty = { views: undefined, kept: undefined, watch: undefined, saves: undefined, shares: undefined };
  for (const value of [undefined, null, 'x', [], {}, { data: null }, { data: [null, 3] }, { data: [{ name: 'views', values: [] }] }]) {
    expect(metricsOf(value)).toEqual(empty);
  }
  expect(metricsOf({ data: [metric('views', '많음'), metric('reels_skip_rate', 140), metric('saved', null), metric('shares', 0)] })).toEqual({ ...empty, shares: 0 });
});

test('릴스만 최신순으로 고르고 이틀째에 저장한 숫자를 먼저 쓴다', () => {
  const media = { data: [reel('old', 9), reel('new', 3), reel('today', 0), reel('feed', 1, { media_product_type: 'FEED' }), reel('bad', 1, { timestamp: 7 }), null] };
  const posts = postsOf(media, { old: lifetime, new: lifetime }, { new: { saves: 12 }, today: { saves: 1 } }, now);
  expect(posts.map(({ id, ago, basis, saves, views }) => [id, ago, basis, saves, views])).toEqual([
    ['today', 0, 'total', undefined, undefined],
    ['new', 3, 'day2', 12, undefined],
    ['old', 9, 'total', 340, 4.2],
  ]);
  expect(coversOf({ data: [reel('a', 1), reel('b', 2, { thumbnail_url: undefined })] })).toEqual({ a: 'https://example.com/a.jpg' });
});

test('캡션의 첫 줄을 릴스의 이름으로 쓴다', () => {
  const nameOf = (caption: unknown) => postsOf({ data: [reel('a', 2, { caption })] }, {}, {}, now)[0].name;
  expect(nameOf('*겨울* 코트 #데일리룩\n둘째 줄')).toBe('"겨울 코트" 릴스');
  expect(nameOf('가나다라마바사아자차카타파하거너')).toBe('"가나다라마바사아자차카타파하…" 릴스');
  expect([undefined, '#광고 #틴트'].map(nameOf)).toEqual(['12월 28일 릴스', '12월 28일 릴스']);
});

test('자주 올린 시간이 없으면 비워 둔다', () => {
  const hours = (list: number[]) => myHourOf({ data: list.map((hour, i) => reel(`${i}`, i, { timestamp: at(i, hour) })) });
  expect(hours([14, 9, 14, 20])).toBe(14);
  expect(hours([14, 9, 11, 20])).toBeNull();
  expect(hours([])).toBeNull();
});

test('답할 댓글만 최신순으로 모은다', () => {
  const comment = (id: string, hoursAgo: number, over: object = {}) => ({
    id,
    text: '바지 어디 거예요?',
    username: 'jun_fit',
    timestamp: at(0, 12 - hoursAgo),
    ...over,
  });
  const mine = { data: [{ id: 'r', text: '네', username: 'ikit.haru' }] };
  const pages = [
    { data: [comment('a', 3), comment('mine', 1, { username: 'ikit.haru' }), comment('done', 1, { replies: mine })] },
    { data: [comment('b', 1, { username: undefined, from: { username: 'sol.log' } }), comment('c', 2, { username: undefined }), { id: 'no-text' }] },
  ];
  expect(messagesOf(pages, '@ikit.haru', now).map(({ id, name, when }) => [id, name, when])).toEqual([
    ['b', 'sol.log', '1시간 전'],
    ['c', '이름 모름', '2시간 전'],
    ['a', 'jun_fit', '3시간 전'],
  ]);
  expect([0, 5, 150, 3000].map((minutes) => agoText(new Date(now.getTime() - minutes * 60000), now))).toEqual(['방금', '5분 전', '2시간 전', '2일 전']);
});

test('접속 시간은 하루를 다 알 때만 쓴다', () => {
  const day = (scale: number, hours = 24) => ({ value: Object.fromEntries(Array.from({ length: hours }, (_, i) => [i, i * scale])) });
  const online = (values: unknown) => onlineOf({ data: [{ name: 'online_followers', period: 'lifetime', values }] });
  expect(online([day(1), day(3), { value: {} }])).toHaveLength(24);
  expect(online([day(1), day(3)])?.[23]).toBe(100);
  expect([online([day(1, 20)]), online([day(0)]), online([]), online('x'), onlineOf({ data: [] })]).toEqual([null, null, null, null, null]);
});

test('오류를 이유로 바꾼다', () => {
  const error = (code: unknown) => failureOf({ error: { message: 'x', type: 'OAuthException', code } });
  expect([190, 10, 200, 4, 1, '190', undefined].map(error)).toEqual(['disconnected', 'disconnected', 'disconnected', 'busy', 'unknown', 'unknown', 'unknown']);
  expect(failureOf({ error: 'x' })).toBe('unknown');
  expect([null, [], { data: [] }].map(failureOf)).toEqual([null, null, null]);
});

test('받은 응답을 모아 화면의 자료를 만든다', () => {
  const answers: Answers = { profile, media: { data: [reel('a', 9)] }, insights: { a: lifetime }, comments: [], online: { error: { code: 100 } }, day2: {} };
  expect(connectionFrom(answers, now)).toMatchObject({
    state: 'on',
    channel: { profile: { name: '하루', handle: '@ikit.haru', followers: 32000 }, posts: [{ id: 'a', basis: 'total', saves: 340 }], messages: [], online: null },
  });
  expect(connectionFrom({ ...answers, media: { error: { code: 190 } } }, now)).toEqual({ state: 'failed', reason: 'disconnected' });
  expect(connectionFrom({ ...answers, profile: { ...profile, account_type: 'PERSONAL' } }, now)).toEqual({ state: 'failed', reason: 'personal' });
  expect(connectionFrom({ ...answers, profile: null }, now)).toEqual({ state: 'failed', reason: 'unknown' });
  expect(profileOf({ username: 'a', followers_count: '많음' })).toEqual({ name: 'a', handle: '@a', followers: undefined, picture: undefined });
});
