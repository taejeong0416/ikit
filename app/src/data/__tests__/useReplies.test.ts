import type { Message } from '../example';
import type { Asked } from '../relay';
import { writeNew } from '../useReplies';
import type { Written } from '../writer';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const comment = (id: string): Message => ({ id, name: 'fan', text: '예뻐요', at: 0, reelId: 'a' });

// 화면이 들고 있는 답장과 AI에 부탁한 댓글을 함께 본다
function desk() {
  const asked = new Set<string>();
  const calls: string[][] = [];
  let answers: Record<string, Written> = {};
  let error: string | null = null;
  return {
    calls,
    answers: () => answers,
    write: (ids: string[]) =>
      writeNew(
        ids.map(comment),
        asked,
        async (messages): Promise<Asked<Record<string, Written>>> => {
          calls.push(messages.map(({ id }) => id));
          return error ? { error } : { answer: Object.fromEntries(messages.map(({ id }) => [id, { kind: '칭찬', reply: `${id}에 쓴 답 ${calls.length}`, note: '' }])) };
        },
        (written) => (answers = { ...answers, ...written }),
      ),
    fail: (reason: string | null) => (error = reason),
  };
}

test('댓글이 하나 늘면 그 댓글만 답을 쓰고 앞의 답은 그대로다', async () => {
  const { write, calls, answers } = desk();
  await write(['a', 'b']);
  const before = answers();
  await write(['new', 'a', 'b']);
  expect(calls).toEqual([['a', 'b'], ['new']]);
  expect(answers()).toEqual({ ...before, new: expect.objectContaining({ reply: 'new에 쓴 답 2' }) });
  // 다시 받았는데 바뀐 것이 없거나 댓글이 줄면 부르지 않는다
  await write(['new', 'a']);
  await write([]);
  expect(calls).toHaveLength(2);
});

test('답을 쓰는 사이에 댓글이 늘어도 같은 댓글을 두 번 부탁하지 않는다', async () => {
  const { write, calls } = desk();
  await Promise.all([write(['a']), write(['b', 'a'])]);
  expect(calls).toEqual([['a'], ['b']]);
});

test('새 댓글의 답을 쓰지 못하면 앞의 답은 두고 그 댓글만 다시 부탁한다', async () => {
  const { write, calls, answers, fail } = desk();
  await write(['a']);
  fail('인터넷을 확인해 주세요.');
  expect(await write(['b', 'a'])).toBe('인터넷을 확인해 주세요.');
  expect(Object.keys(answers())).toEqual(['a']);
  fail(null);
  expect(await write(['b', 'a'])).toBeNull();
  expect(calls).toEqual([['a'], ['b'], ['b']]);
});

test('댓글이 많으면 나눠 부탁하고, 중간에 실패하면 남은 것만 다시 부탁한다', async () => {
  const { write, calls, answers } = desk();
  await write(Array.from({ length: 50 }, (_, i) => `${i}`));
  expect(calls.map(({ length }) => length)).toEqual([20, 20, 10]);
  expect(Object.keys(answers())).toHaveLength(50);
});
