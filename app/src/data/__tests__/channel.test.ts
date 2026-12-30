import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

import { connectionOf, FIXTURES, noticeOf } from '../channel';
import { ABOUT_ME, ME, MESSAGES, MY_HOUR, ONLINE, POSTS } from '../example';
import { summaryOf, waitOf } from '../insights';

const src = join(__dirname, '../..');
const postsOf = (name: string) => {
  const one = FIXTURES[name];
  return one.state === 'on' ? one.channel.posts : [];
};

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

test('예시를 켜면 예시 자료를 주고, 끄면 연결하지 않은 것이다', () => {
  expect(connectionOf(true, undefined)).toMatchObject({
    state: 'on',
    channel: { profile: ME, posts: POSTS, messages: MESSAGES, about: ABOUT_ME, online: ONLINE, myHour: MY_HOUR },
  });
  expect(connectionOf(false, undefined)).toEqual({ state: 'off' });
  expect(connectionOf(false, '없는 이름')).toEqual({ state: 'off' });
  // 같은 자료를 돌려줘야 답장을 다시 쓰지 않는다
  expect(connectionOf(true, undefined)).toBe(connectionOf(true, undefined));
});

test('개발용 자료가 표의 상태를 만든다', () => {
  expect(summaryOf(postsOf('few'))).toEqual({ kind: 'wait', wait: { more: 2 } });
  expect(summaryOf(postsOf('empty'))).toEqual({ kind: 'wait', wait: { more: 4 } });
  expect(waitOf(postsOf('young')[0], postsOf('young'))).toEqual({ days: 2 });
  expect(summaryOf(postsOf('total')).kind).toBe('standout');
  expect(summaryOf(postsOf('usual')).kind).toBe('usual');
  expect(FIXTURES.small).toMatchObject({ channel: { online: null, profile: { followers: 64 } } });
  expect(FIXTURES.quiet).toMatchObject({ channel: { messages: [] } });
});

test('자료가 없으면 다음에 할 일을 알려 준다', () => {
  const actionOf = (name: string) => {
    const one = FIXTURES[name];
    return one.state === 'on' ? null : noticeOf(one).button?.action;
  };
  expect(['loading', 'offline', 'busy', 'disconnected', 'personal'].map(actionOf)).toEqual([undefined, 'retry', 'retry', 'connect', 'retry']);
});
