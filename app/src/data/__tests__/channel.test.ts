import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { CAN_CONNECT, connectionOf, FIXTURES, missingPart, noticeOf, sourceOf, staleText, type Channel, type Connection, type Source } from '../channel';
import { ABOUT_ME, ME, MY_HOUR, ONLINE, POSTS } from '../example';
import { bestOf, noteOf, readPost, summaryOf, tagOf, waitOf } from '../insights';
import { createStore } from '../useChannel';

jest.mock('expo-file-system', () => {
  class File {
    exists = false;
    create() {}
    writeSync() {}
    moveSync() {}
  }
  return { Directory: class {}, File, Paths: {} };
});

const src = join(__dirname, '../..');
// 앱처럼 받은 뒤에 화면의 자료로 바꾼다
async function receive(source: Source): Promise<Connection> {
  const store = createStore(source);
  await store.refresh();
  return connectionOf(store.get(), source.about);
}
async function open(name: string): Promise<Channel> {
  const connection = await receive(FIXTURES[name]());
  if (connection.state !== 'on') throw new Error(`${name}: ${connection.state}`);
  return connection.channel;
}

test('화면은 예시 자료를 직접 불러오지 않는다', () => {
  const files = [join(src, '../App.tsx'), ...readdirSync(join(src, 'screens')).map((name) => join(src, 'screens', name))];
  expect(files.length).toBeGreaterThan(10);
  const taken = files.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/import\s*\{([^}]*)\}\s*from\s*'[^']*\/data\/(?:example|covers)'/g)]
      .flatMap(([, names]) => names.match(/\b(POSTS|MESSAGES|ONLINE|ME|BEST|ABOUT_ME|MY_HOUR|COVERS)\b/g) ?? [])
      .map((name) => `${file}: ${name}`),
  );
  expect(taken).toEqual([]);
});

test('예시를 켜면 받기 전부터 예시 자료가 있고, 끄면 연결하지 않은 것이다', async () => {
  const example = sourceOf(true, undefined)!;
  const store = createStore(example);
  const first = connectionOf(store.get(), example.about);
  expect(first).toMatchObject({ state: 'on', channel: { profile: ME, about: ABOUT_ME, online: ONLINE, myHour: MY_HOUR } });
  await store.refresh();
  const [before, after] = [first, connectionOf(store.get(), example.about)].map((one) => (one.state === 'on' ? one.channel : null)!);
  expect(after.posts.map(({ id, day2 }) => [id, day2])).toEqual(POSTS.map(({ id, day2 }) => [id, day2]));
  expect(after.posts.map(({ name }) => name)).toEqual(before.posts.map(({ name }) => name));
  expect(after.messages.find(({ id }) => id === 'q1')).toMatchObject({ reel: '니트 릴스' });
  expect(staleText(after.status.insights, '숫자예요')).toBeNull();
  expect(sourceOf(false, undefined)).toBeNull();
  expect(sourceOf(false, '없는 이름')).toBeNull();
  expect(connectionOf(null)).toEqual({ state: 'off' });
});

test('댓글만 실패하면 분석은 그대로 나오고 댓글 화면만 이유를 적는다', async () => {
  const channel = await open('noComments');
  expect(summaryOf(channel.posts).kind).toBe('resultFirst');
  expect(channel.messages).toEqual([]);
  expect(missingPart(channel, 'insights')).toBeNull();
  const lacking = missingPart(channel, 'comments')!;
  expect(lacking).toEqual({ state: 'failed', reason: 'denied', part: 'comments' });
  expect(noticeOf(lacking)).toMatchObject({ title: '댓글을\n볼 권한이 없어요', body: expect.stringContaining('다시 연결') });
});

test('지표만 실패하면 릴스는 남기고 다시 연결하라고 한다', async () => {
  const channel = await open('noInsights');
  expect(channel.posts).toHaveLength(12);
  expect(channel.posts.every(({ day2, total }) => !day2 && !total)).toBe(true);
  const { title, body } = noticeOf(missingPart(channel, 'insights')!);
  expect(`${title} ${body}`).toMatch(/권한.*다시 연결/s);
  expect(`${title} ${body}`).not.toMatch(/늦|기다/);
});

test('개발용 자료가 표의 상태를 만든다', async () => {
  const summary = async (name: string) => summaryOf((await open(name)).posts);
  expect(await summary('few')).toEqual({ kind: 'wait', wait: { more: 2 } });
  expect(await summary('empty')).toEqual({ kind: 'wait', wait: { more: 4 } });
  expect((await summary('total')).kind).toBe('standout');
  expect((await summary('usual')).kind).toBe('usual');
  expect((await summary('tiny')).kind).toBe('usual');
  const [young, mixed, many, quiet, empty] = await Promise.all(['young', 'mixed', 'many', 'quiet', 'empty'].map(open));
  expect(waitOf(young.posts[0], young.posts)).toEqual({ days: 2 });
  expect(waitOf(mixed.posts[0], mixed.posts)).toEqual({ days: 4 });
  expect(mixed.posts.slice(1).every((post) => waitOf(post, mixed.posts) === null)).toBe(true);
  expect(many.posts).toHaveLength(30);
  expect(quiet.messages).toEqual([]);
  expect(empty).toMatchObject({ online: null, profile: { followers: 12 } });
});

test('받아 둔 자료가 있으면 받지 못해도 함께 보여 주고 언제 받았는지 적는다', async () => {
  const [stale, expired] = await Promise.all(['stale', 'expired'].map(open));
  expect(stale.posts).toHaveLength(12);
  expect(stale.messages.length).toBeGreaterThan(0);
  expect(staleText(stale.status.insights, '숫자예요')).toBe('어제 받은 숫자예요. 인터넷에 연결되지 않아 새로 받지 못했어요.');
  expect(staleText(expired.status.comments, '댓글이에요')).toMatch(/^어제 받은 댓글이에요\. .*다시 연결해 주세요\.$/);
});

test('받은 때는 자정을 넘긴 날로 센다', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
  const read = (from: number, now: number, loading = false) => staleText({ at: from, loading, failed: loading ? null : 'offline' }, '숫자예요', now);
  expect(read(at(30, 23, 50), at(31, 0, 10))).toMatch(/^어제 받은/);
  expect(read(at(31, 0, 10), at(31, 23, 50))).toMatch(/^23시간 전에 받은/);
  expect(read(at(28, 23), at(31, 1))).toMatch(/^3일 전에 받은/);
  expect(read(at(31, 10), at(31, 10))).toMatch(/^방금 받은/);
  // 새로 받는 중에는 오래된 것일 때만 알린다
  expect(read(at(31, 10), at(31, 10, 30), true)).toBeNull();
  expect(read(at(30, 10), at(31, 10), true)).toBe('어제 받은 숫자예요. 새로 받고 있어요.');
});

test('자료가 없으면 다음에 할 일을 알려 주고, 연결할 수 없는 동안 연결 버튼을 두지 않는다', async () => {
  const actionOf = async (name: string) => {
    const connection = await receive(FIXTURES[name]());
    return connection.state === 'on' ? 'on' : (noticeOf(connection).button?.action ?? null);
  };
  expect(await Promise.all(['offline', 'busy', 'personal', 'subway'].map(actionOf))).toEqual(['retry', 'retry', 'retry', 'retry']);
  expect(await actionOf('disconnected')).toBe(CAN_CONNECT ? 'connect' : null);
  expect(noticeOf({ state: 'loading' }).button).toBeNull();
  expect(noticeOf({ state: 'off' })).toMatchObject(CAN_CONNECT ? { button: { action: 'connect' } } : { button: null, title: expect.stringContaining('준비') });
});

test('저장과 공유가 몇 회인 계정에는 표시도 이어서 찍으라는 말도 없다', async () => {
  const { posts } = await open('tiny');
  expect(posts[0].day2).toMatchObject({ saves: 0, shares: 3 });
  expect(posts.map((post) => tagOf(post, posts))).toEqual(posts.map(() => null));
  expect(noteOf(posts[0], posts)).toBe('평소와 비슷해요');
  expect(readPost(posts[0], posts).text).not.toContain('많아요');
  expect(bestOf(posts)).toBeNull();
});
