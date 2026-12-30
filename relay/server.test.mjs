import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRelay } from './server.mjs';

const key = 'k'.repeat(24);
const answer = { reply: '컷 1을 지웠어요.', edits: [{ do: 'delete_cut', cut: 1 }] };

async function withRelay(ask, run) {
  const server = createRelay({ key, ask });
  await new Promise((done) => server.listen(0, done));
  const url = `http://127.0.0.1:${server.address().port}`;
  const post = (body, auth = `Bearer ${key}`, task = 'chat') => fetch(`${url}/${task}`, { method: 'POST', headers: { authorization: auth }, body });
  try {
    await run(post);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

test('암호가 짧으면 켜지지 않는다', () => {
  assert.throws(() => createRelay({ key: 'short' }));
});

test('암호가 맞는 요청만 넘긴다', async () => {
  const seen = [];
  await withRelay(async (input) => (seen.push(input), answer), async (post) => {
    assert.equal((await post('{"request":"x"}', 'Bearer wrong')).status, 401);
    assert.equal(seen.length, 0);
    const res = await post('{"request":"지워 줘"}');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), answer);
    assert.deepEqual(seen, [{ request: '지워 줘' }]);
  });
});

test('형식이 틀리거나 큰 요청을 막는다', async () => {
  await withRelay(async () => answer, async (post) => {
    assert.equal((await post('{')).status, 400);
    assert.equal((await post('{}')).status, 400);
    assert.equal((await post(JSON.stringify({ request: 'x'.repeat(70000) }))).status, 413);
  });
});

test('동시에 두 개까지만 받고, 실패하면 502를 준다', async () => {
  let release;
  const wait = new Promise((done) => (release = done));
  await withRelay(async ({ request }) => {
    if (request === 'fail') throw new Error('끝남');
    await wait;
    return answer;
  }, async (post) => {
    const first = [post('{"request":"a"}'), post('{"request":"b"}')];
    await new Promise((done) => setTimeout(done, 200));
    assert.equal((await post('{"request":"c"}')).status, 429);
    release();
    assert.deepEqual((await Promise.all(first)).map((r) => r.status), [200, 200]);
    assert.equal((await post('{"request":"fail"}')).status, 502);
  });
});

test('주소에 맞는 요청으로 넘기고, 필요한 입력이 없으면 막는다', async () => {
  const auth = `Bearer ${key}`;
  const seen = [];
  await withRelay(async (_input, task) => (seen.push(task), answer), async (post) => {
    assert.equal((await post('{"request":"안녕","today":"2026-12-24"}', auth, 'assistant')).status, 200);
    assert.equal((await post('{"name":"릴스","captions":[]}', auth, 'caption')).status, 200);
    assert.equal((await post('{"comments":[]}', auth, 'replies')).status, 200);
    assert.equal((await post('{"docs":[],"source":{}}', auth, 'wiki')).status, 200);
    assert.deepEqual(seen, ['assistant', 'caption', 'replies', 'wiki']);
    assert.equal((await post('{"docs":[]}', auth, 'wiki')).status, 400);
    assert.equal((await post('{"request":"안녕"}', auth, 'assistant')).status, 400);
    assert.equal((await post('null', auth, 'replies')).status, 400);
    assert.equal((await post('{"request":"x"}', auth, 'toString')).status, 404);
    assert.equal((await post('{"comments":[]}', 'Bearer wrong', 'replies')).status, 401);
  });
});
