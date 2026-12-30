import { connectionOf, FIXTURES, type Failure, type Got, type Measured, type Reel, type Source, type State } from '../channel';
import type { Message } from '../example';
import { noteOf } from '../insights';
import { commentsFrom, insightsFrom, onlineFrom, profileFrom, reelsFrom } from '../instagram';
import { createStore, mergeInsights, parseKept } from '../useChannel';

const mockDisk = new Map<string, string>();
jest.mock('expo-file-system', () => {
  class File {
    name: string;
    constructor(_dir: string, name: string) {
      this.name = name;
    }
    get exists() {
      return mockDisk.has(this.name);
    }
    create() {
      mockDisk.set(this.name, '');
    }
    writeSync(text: string) {
      mockDisk.set(this.name, text);
    }
    textSync() {
      return mockDisk.get(this.name);
    }
    delete() {
      mockDisk.delete(this.name);
    }
    moveSync(to: { name: string }) {
      mockDisk.set(to.name, mockDisk.get(this.name)!);
      mockDisk.delete(this.name);
    }
  }
  return { Paths: { document: 'doc' }, File, Directory: File };
});

beforeEach(() => {
  mockDisk.clear();
  jest.useFakeTimers({ now: new Date('2026-12-31T03:00:00Z') });
});
afterEach(() => jest.useRealTimers());

const HOUR = 60 * 60 * 1000;
const reel = (id: string, hoursAgo: number): Reel => ({ id, name: `${id} 릴스`, at: Date.now() - hoursAgo * HOUR });
const comment = (id: string, hoursAgo = 1): Message => ({ id, name: 'fan', text: '예뻐요', at: Date.now() - hoursAgo * HOUR, reelId: 'a' });
const ok = async <T>(data: T): Promise<Got<T>> => ({ data });
const no = async (failed: Failure): Promise<Got<never>> => ({ failed });
const make = (over: Partial<Source> = {}): Source => ({
  id: 'account-1',
  about: [],
  keeps: true,
  profile: () => ok({ name: '하루', handle: '@haru' }),
  posts: () => ok([reel('a', 200), reel('b', 300)]),
  insights: (reels) => ok(Object.fromEntries(reels.map(({ id }): [string, Measured] => [id, { total: { saves: 10 } }]))),
  comments: () => ok([comment('c1')]),
  online: () => ok(null),
  ...over,
});
const channelOf = (state: State) => {
  const connection = connectionOf(state);
  if (connection.state !== 'on') throw new Error(connection.state);
  return connection.channel;
};

test('받은 것을 저장해 두고, 다시 열면 먼저 보여 주고, 받지 못해도 남는다', async () => {
  await createStore(make()).refresh();
  expect([...mockDisk.keys()]).toEqual(['channel.json']);
  jest.setSystemTime(Date.now() + 24 * HOUR);

  const off = () => no('offline');
  const again = createStore(make({ profile: off, posts: off, insights: off, comments: off, online: off }));
  const before = channelOf(again.get());
  expect([before.posts.length, before.messages.length, before.profile?.name]).toEqual([2, 1, '하루']);
  const receiving = again.refresh();
  expect(again.get().posts).toMatchObject({ loading: true, data: [{ id: 'a' }, { id: 'b' }] });
  await receiving;
  const after = channelOf(again.get());
  expect(after.posts.map(({ total }) => total)).toEqual([{ saves: 10 }, { saves: 10 }]);
  expect(after.status.insights).toEqual(expect.objectContaining({ failed: 'offline', loading: false, at: Date.now() - 24 * HOUR }));
  // 며칠 지났는지는 저장할 때가 아니라 볼 때 센다
  expect(after.posts[0].ago - before.posts[0].ago).toBe(0);
  expect(after.posts[0].ago).toBe(9);
});

test('다른 계정이나 다른 판의 자료와 깨진 파일은 읽지 않는다', async () => {
  await createStore(make()).refresh();
  expect(createStore(make({ id: 'account-2' })).get().posts.data).toBeNull();
  const text = mockDisk.get('channel.json')!;
  expect(Object.keys(parseKept(text, 'account-1'))).toEqual(['profile', 'posts', 'insights', 'comments', 'online']);
  expect(parseKept(text.replace('"version":1', '"version":0'), 'account-1')).toEqual({});
  expect(parseKept(text.slice(0, 40), 'account-1')).toEqual({});
  expect(parseKept('{"version":1,"id":"a","parts":{"posts":{"data":"x","at":1},"comments":{"data":[]}}}', 'a')).toEqual({});
});

test('새 파일로 바꾸다 꺼졌으면 새로 쓴 파일을 읽는다', async () => {
  await createStore(make()).refresh();
  mockDisk.set('channel-next.json', mockDisk.get('channel.json')!);
  mockDisk.delete('channel.json');
  expect(createStore(make()).get().posts.data).toHaveLength(2);
});

test('자료마다 따로 실패한다', async () => {
  const store = createStore(make({ comments: () => no('denied'), online: () => Promise.reject(new Error('x')) }));
  await store.refresh();
  expect(channelOf(store.get()).posts[0].total).toEqual({ saves: 10 });
  expect([store.get().comments.failed, store.get().online.failed, store.get().insights.failed]).toEqual(['denied', 'unknown', null]);
});

test('프로필을 받지 못하면 내 댓글을 가려낼 수 없어 댓글도 받지 않는다', async () => {
  const comments = jest.fn(() => ok([comment('c1')]));
  const store = createStore(make({ profile: () => no('unknown'), comments }));
  await store.refresh();
  expect(comments).not.toHaveBeenCalled();
  expect(channelOf(store.get()).posts).toHaveLength(2);
});

test('30초가 지나면 실패로 보고 늦게 온 답은 버린다. 먼저 받은 것은 남긴다', async () => {
  let answer: (got: Got<Record<string, Measured>>) => void = () => {};
  const store = createStore(make({ insights: () => new Promise((done) => (answer = done)) }));
  const receiving = store.refresh();
  await jest.advanceTimersByTimeAsync(29000);
  expect(connectionOf(store.get()).state).toBe('loading');
  await jest.advanceTimersByTimeAsync(2000);
  await receiving;
  expect(store.get().insights).toMatchObject({ loading: false, failed: 'unknown', data: null });
  expect(channelOf(store.get()).messages).toHaveLength(1);
  answer({ data: { a: { total: { saves: 1 } } } });
  await jest.advanceTimersByTimeAsync(10);
  expect(store.get().insights.data).toBeNull();
});

test('개발용 자료: 처음에는 받는 중이고, 끝내 답이 없으면 실패하고, 다시 시도하면 실제로 다시 받는다', async () => {
  const loading = createStore(FIXTURES.loading());
  const receiving = loading.refresh();
  expect(connectionOf(loading.get()).state).toBe('loading');
  await jest.advanceTimersByTimeAsync(30001);
  await receiving;
  expect(connectionOf(loading.get())).toEqual({ state: 'failed', reason: 'unknown' });

  const subway = createStore(FIXTURES.subway());
  await subway.refresh();
  expect(connectionOf(subway.get())).toEqual({ state: 'failed', reason: 'offline' });
  await subway.refresh();
  expect(connectionOf(subway.get()).state).toBe('on');
});

test('받는 중에 또 부르면 한 번만 받는다', async () => {
  const posts = jest.fn(() => ok([reel('a', 200)]));
  const store = createStore(make({ posts }));
  await Promise.all([store.refresh(), store.refresh()]);
  expect(posts).toHaveBeenCalledTimes(1);
  await store.refresh();
  expect(posts).toHaveBeenCalledTimes(2);
});

test('모두 지운 뒤에 늦게 온 답은 다시 저장하지 않는다', async () => {
  const store = createStore(FIXTURES.slow());
  const receiving = store.refresh();
  store.stop();
  await jest.advanceTimersByTimeAsync(40000);
  await receiving;
  expect(mockDisk.size).toBe(0);
});

test('저장하지 못해도 화면에는 나온다', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const set = jest.spyOn(mockDisk, 'set').mockImplementation(() => {
    throw new Error('자리가 없다');
  });
  const store = createStore(make());
  await store.refresh();
  expect(channelOf(store.get()).posts).toHaveLength(2);
  expect(warn).toHaveBeenCalled();
  set.mockRestore();
  warn.mockRestore();
});

test('릴스 300개와 댓글 80개를 받아도 정한 만큼만 쓰고, 숫자도 그 릴스만 부탁한다', async () => {
  const asked: number[] = [];
  const store = createStore(
    make({
      posts: () => ok(Array.from({ length: 300 }, (_, i) => reel(`${i}`, i * 24))),
      insights: async (reels) => (asked.push(reels.length), { data: {} }),
      comments: async (reels) => (asked.push(reels.length), { data: [...Array.from({ length: 80 }, (_, i) => comment(`${i}`)), comment('old', 15 * 24)] }),
    }),
  );
  await store.refresh();
  expect(channelOf(store.get()).posts).toHaveLength(30);
  expect(asked).toEqual([30, 30]);
  expect(channelOf(store.get()).messages).toHaveLength(50);
  const old = createStore(make({ comments: () => ok([comment('new', 13 * 24), comment('old', 15 * 24)]) }));
  await old.refresh();
  expect(old.get().comments.data?.map(({ id }) => id)).toEqual(['new']);
});

test('올린 지 48-72시간에 받은 숫자만 이틀째 숫자로 남긴다', async () => {
  const reels = [reel('early', 47.9), reel('day2', 48), reel('late', 72), reel('kept', 100), reel('gone', 60)];
  const total = { views: 2, saves: 5 };
  const got = Object.fromEntries(['early', 'day2', 'late', 'kept'].map((id): [string, Measured] => [id, { total }]));
  const before = { kept: { day2: { saves: 3 }, total: { saves: 4 } }, gone: { total: { saves: 9 } }, old: { total: { saves: 1 } } };
  expect(mergeInsights(reels, before, got, Date.now())).toEqual({
    early: { total, day2: undefined },
    day2: { total, day2: total },
    late: { total, day2: undefined },
    kept: { total, day2: { saves: 3 } },
    // 이번에 답이 없는 릴스는 앞의 숫자를 둔다
    gone: { total: { saves: 9 } },
  });
  // 처음에 비어 있던 지표는 그 사이에 받은 것으로 채우고, 먼저 받은 것은 그대로 둔다
  expect(mergeInsights([reel('a', 60)], { a: { day2: { saves: 3 } } }, { a: { total } }, Date.now()).a.day2).toEqual({ views: 2, saves: 3 });
});

// 실제로 올 응답의 모양으로 처음부터 끝까지 받아 본다
test('Meta 모양의 응답을 받아 화면의 자료로 만든다', async () => {
  const media = {
    data: Array.from({ length: 6 }, (_, i) => ({
      id: `m${i}`,
      caption: `릴스 ${i}`,
      media_type: 'VIDEO',
      media_product_type: 'REELS',
      timestamp: new Date(Date.now() - (i * 7 + 8) * 24 * HOUR).toISOString().replace('.000Z', '+0000'),
    })),
  };
  const insightsOf = (saved: number) => ({ data: [{ name: 'saved', period: 'lifetime', values: [{ value: saved }] }, { name: 'reels_skip_rate', values: [{ value: 35 }] }] });
  const raw = { m0: insightsOf(90), m1: insightsOf(30), m2: insightsOf(28), m3: insightsOf(33), m4: insightsOf(30), m5: { error: { code: 100, message: 'posted before business conversion' } } };
  const talk = { m1: { data: [{ id: 'c1', text: '어디 거예요?', username: 'fan', timestamp: '2026-12-31T02:30:00+0000' }] } };
  const source = make({
    profile: async () => profileFrom({ username: 'haru', account_type: 'MEDIA_CREATOR', followers_count: 64 }),
    posts: async () => reelsFrom(media),
    insights: async (reels) => insightsFrom(reels, raw),
    comments: async (_, me) => commentsFrom(talk, me.handle),
    online: async () => onlineFrom({ error: { code: 100 } }, null),
  });
  const store = createStore(source);
  await store.refresh();
  const { posts, messages, online, status } = channelOf(store.get());
  // 일주일에 한 번 올리는 계정도 누적끼리 비교한다
  expect(noteOf(posts[0], posts)).toBe('저장이 평소의 3.0배');
  expect(noteOf(posts[5], posts)).toBe('아직 비교할 수 없어요');
  expect(messages).toMatchObject([{ id: 'c1', reel: '"릴스 1" 릴스' }]);
  expect([online, status.online.failed]).toEqual([null, 'unknown']);
});
