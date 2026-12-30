import type { Reel } from '../channel';
import { commentsFrom, dropOddUnits, failureOf, insightsFrom, isDay2, metricsOf, onlineFrom, profileFrom, reelsFrom } from '../instagram';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

// 한국 시각으로 적힌 기대값은 한국 시간대의 PC에서만 확인한다
const inSeoul = new Date(2026, 0, 1).getTimezoneOffset() === -540 ? test : test.skip;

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

function dataOf<T>(got: { data: T } | { failed: unknown }): T {
  if ('failed' in got) throw new Error(`실패: ${got.failed}`);
  return got.data;
}
const reelsOf = (...list: unknown[]) => dataOf(reelsFrom({ data: list }));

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

test('아무도 보지 않은 릴스에는 비율과 평균을 적지 않는다', () => {
  const none = { data: [metric('views', 0), metric('reels_skip_rate', 0), metric('ig_reels_avg_watch_time', 0), metric('saved', 0)] };
  expect(metricsOf(none)).toEqual({ views: 0, kept: undefined, watch: undefined, saves: 0, shares: undefined });
});

const LONG_AGO: Reel[] = ['a', 'b', 'c'].map((id) => ({ id, name: id, at: new Date(2026, 11, 1).getTime() }));
const answersOf = (name: string, values: number[]) => Object.fromEntries(values.map((value, i) => [LONG_AGO[i].id, { data: [metric('views', 1000), metric(name, value)] }]));
const readAll = (name: string, values: number[], key: 'kept' | 'watch', reels = LONG_AGO) => {
  const data = dataOf(insightsFrom(reels, answersOf(name, values)));
  return reels.map(({ id }) => data[id]?.total?.[key]);
};

test('건너뛴 비율이 0에서 1 사이로 오면 99%라고 적지 않고 비운다', () => {
  expect(readAll('reels_skip_rate', [0.29, 0.41, 0.6], 'kept')).toEqual([undefined, undefined, undefined]);
  expect(readAll('reels_skip_rate', [0.29, 1, 0], 'kept')).toEqual([undefined, undefined, undefined]);
  // 퍼센트로 온 계정에서 하나만 낮은 것은 그대로 쓴다
  expect(readAll('reels_skip_rate', [29, 41, 0.5], 'kept')).toEqual([71, 59, 99.5]);
  // 다른 지표는 남는다
  expect(dataOf(insightsFrom(LONG_AGO, answersOf('reels_skip_rate', [0.29, 0.41, 0.6]))).a.total?.views).toBe(0.1);
});

test('시청 시간의 단위가 초나 마이크로초이면 틀린 숫자를 적지 않고 비운다', () => {
  expect(readAll('ig_reels_avg_watch_time', [12400, 9000, 15000], 'watch')).toEqual([12.4, 9, 15]);
  expect(readAll('ig_reels_avg_watch_time', [12.4, 9, 15], 'watch')).toEqual([undefined, undefined, undefined]);
  expect(readAll('ig_reels_avg_watch_time', [12.4e6, 9e6, 15e6], 'watch')).toEqual([undefined, undefined, undefined]);
  // 길이를 알면 되풀이해 본 것까지만 믿는다
  const short = LONG_AGO.map((one) => ({ ...one, seconds: 7 }));
  expect(readAll('ig_reels_avg_watch_time', [9000, 21000, 60000], 'watch', short)).toEqual([9, 21, undefined]);
  expect(dropOddUnits([])).toEqual([]);
});

test('서버가 이틀째에 받아 둔 숫자도 48-72시간에 받은 것만 쓴다', () => {
  const HOUR = 60 * 60 * 1000;
  const posted = LONG_AGO[0].at;
  expect([47.99, 48, 71.99, 72].map((hours) => isDay2(posted, posted + hours * HOUR))).toEqual([false, true, true, false]);
  const taken = (hours: number) => ({ at: posted + hours * HOUR, insights: { data: [metric('saved', 12)] } });
  const data = dataOf(insightsFrom(LONG_AGO, { a: lifetime, b: lifetime }, { a: taken(50), b: taken(30) }));
  // 이틀째에 빠진 지표를 누적 숫자로 채우지 않는다
  expect(data.a.day2).toEqual({ saves: 12 });
  expect(data.a.total?.saves).toBe(340);
  expect([data.b.day2, data.c]).toEqual([undefined, undefined]);
});

test('릴스만 최신순으로 고른다', () => {
  const reels = reelsOf(reel('old', 9), reel('new', 3), reel('today', 0), reel('feed', 1, { media_product_type: 'FEED' }), reel('bad', 1, { timestamp: 7 }), null);
  expect(reels.map(({ id }) => id)).toEqual(['today', 'new', 'old']);
  expect(reels[0].cover).toBe('https://example.com/today.jpg');
  expect(reelsFrom({})).toEqual({ failed: 'unknown' });
  expect(reelsFrom({ data: [] })).toEqual({ data: [] });
});

inSeoul('UTC로 온 시각이 한국 날짜로 넘어가는 경계가 맞다', () => {
  const plain = (id: string, timestamp: string) => reel(id, 0, { caption: undefined, timestamp });
  const reels = reelsOf(plain('a', '2026-12-28T14:59:59+0000'), plain('b', '2026-12-28T15:00:00+0000'), plain('c', '2026-12-31T15:00:00+0000'));
  // 한국은 UTC보다 9시간 빠르다
  expect(reels.map(({ id, name }) => [id, name])).toEqual([
    ['c', '1월 1일 릴스'],
    ['b', '12월 29일 릴스'],
    ['a', '12월 28일 릴스'],
  ]);
  expect(reels[2].at).toBe(Date.UTC(2026, 11, 28, 14, 59, 59));
  // 시간대가 다르게 적혀도 같은 때다
  expect(reelsOf(plain('a', '2026-12-29T00:00:00+0900'))[0].at).toBe(Date.UTC(2026, 11, 28, 15));
});

test('캡션의 첫 줄을 릴스의 이름으로 쓴다', () => {
  const nameOf = (caption: unknown) => reelsOf(reel('a', 2, { caption }))[0].name;
  expect(nameOf('*겨울* 코트 #데일리룩\n둘째 줄')).toBe('"겨울 코트" 릴스');
  expect(nameOf('가나다라마바사아자차카타파하거너')).toBe('"가나다라마바사아자차카타파하…" 릴스');
  expect([undefined, '#광고 #틴트'].map(nameOf)).toEqual(['12월 28일 릴스', '12월 28일 릴스']);
});

test('같은 날 올린 캡션 없는 릴스는 이름에 시각을 붙인다', () => {
  const plain = (id: string, daysAgo: number, hour: number) => reel(id, daysAgo, { caption: '', timestamp: at(daysAgo, hour) });
  const names = reelsOf(plain('a', 2, 9), plain('b', 2, 18), plain('c', 3, 9), reel('d', 2)).map(({ id, name }) => [id, name]);
  expect(Object.fromEntries(names)).toEqual({ a: '12월 28일 09:00 릴스', b: '12월 28일 18:00 릴스', c: '12월 27일 릴스', d: '"요즘 매일 바르는 틴트" 릴스' });
});

test('답할 댓글만 최신순으로 모으고 어느 릴스인지 적는다', () => {
  const comment = (id: string, hoursAgo: number, over: object = {}) => ({
    id,
    text: '바지 어디 거예요?',
    username: 'jun_fit',
    timestamp: at(0, 12 - hoursAgo),
    ...over,
  });
  const mine = { data: [{ id: 'r', text: '네', username: 'ikit.haru' }] };
  const pages = {
    r1: { data: [comment('a', 3), comment('mine', 1, { username: 'ikit.haru' }), comment('done', 1, { replies: mine })] },
    r2: { data: [comment('b', 1, { username: undefined, from: { username: 'sol.log' } }), comment('c', 2, { username: undefined }), { id: 'no-text' }] },
    r3: { data: [] },
  };
  const comments = dataOf(commentsFrom(pages, '@ikit.haru'));
  expect(comments.map(({ id, name, reelId }) => [id, name, reelId])).toEqual([
    ['b', 'sol.log', 'r2'],
    ['c', '이름 모름', 'r2'],
    ['a', 'jun_fit', 'r1'],
  ]);
  expect(comments[0].at).toBe(now.getTime() - 60 * 60 * 1000);
});

const SUMMER = '2026-07-15T07:00:00+0000';
const WINTER = '2026-12-29T08:00:00+0000';
// hour시에만 많이 접속한 하루
const dayWithPeak = (hour: number, end_time?: string) => ({ value: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, i === hour ? 100 : 10])), end_time });
const online = (values: unknown, zone: string | null = 'Asia/Seoul') => onlineFrom({ data: [{ name: 'online_followers', period: 'lifetime', values }] }, zone, now);

inSeoul('접속 시간은 받은 시간대에서 휴대폰의 시간으로 옮긴다', () => {
  const peakIn = (zone: string, hour: number, end?: string) => dataOf(online([dayWithPeak(hour, end)], zone))!.indexOf(100);
  expect(peakIn('Asia/Seoul', 21)).toBe(21);
  expect(peakIn('UTC', 12)).toBe(21);
  expect(peakIn('UTC', 20)).toBe(5);
  // 로스앤젤레스는 겨울에 17시간, 여름에 16시간 느리다
  expect(peakIn('America/Los_Angeles', 4, WINTER)).toBe(21);
  expect(peakIn('America/Los_Angeles', 5, SUMMER)).toBe(21);
});

test('접속 시간은 하루를 다 알고 시간대를 알 때만 쓴다', () => {
  const day = (scale: number, hours = 24) => ({ value: Object.fromEntries(Array.from({ length: hours }, (_, i) => [i, i * scale])) });
  expect(dataOf(online([day(1), day(3), { value: {} }]))).toHaveLength(24);
  expect([online([day(1, 20)]), online([day(0)]), online([]), online('x'), online([day(1)], null), onlineFrom({ data: [] }, 'UTC')].map(dataOf)).toEqual(Array(6).fill(null));
  expect(onlineFrom({ error: { code: 10 } }, 'UTC')).toEqual({ failed: 'denied' });
});

test('오류를 이유로 바꾼다', () => {
  const error = (code: unknown) => failureOf({ error: { message: 'x', type: 'OAuthException', code } });
  expect([190, 10, 200, 4, 1, '190', undefined].map(error)).toEqual(['disconnected', 'denied', 'denied', 'busy', 'unknown', 'unknown', 'unknown']);
  expect(failureOf({ error: 'x' })).toBe('unknown');
  expect([null, [], { data: [] }].map(failureOf)).toEqual([null, null, null]);
});

test('릴스 하나만 답이 없으면 그 릴스만 비우고, 권한이나 토큰이 없으면 모두 실패로 본다', () => {
  const bad = (code: number) => ({ error: { code } });
  expect(Object.keys(dataOf(insightsFrom(LONG_AGO, { a: lifetime, b: bad(100), c: lifetime })))).toEqual(['a', 'c']);
  expect(insightsFrom(LONG_AGO, { a: bad(100), b: bad(100) })).toEqual({ failed: 'unknown' });
  expect(insightsFrom(LONG_AGO, { a: lifetime, b: bad(190) })).toEqual({ failed: 'disconnected' });
  expect(commentsFrom({ a: { data: [] }, b: bad(10) }, '@me')).toEqual({ failed: 'denied' });
  expect(insightsFrom([], {})).toEqual({ data: {} });
});

test('프로필을 읽고 개인 계정을 가려낸다', () => {
  expect(profileFrom(profile)).toEqual({ data: { name: '하루', handle: '@ikit.haru', followers: 32000, picture: undefined } });
  expect(profileFrom({ username: 'a', followers_count: '많음' })).toEqual({ data: { name: 'a', handle: '@a', followers: undefined, picture: undefined } });
  expect(profileFrom({ ...profile, account_type: 'PERSONAL' })).toEqual({ failed: 'personal' });
  expect(profileFrom({ error: { code: 190 } })).toEqual({ failed: 'disconnected' });
  expect(profileFrom(null)).toEqual({ failed: 'unknown' });
});
