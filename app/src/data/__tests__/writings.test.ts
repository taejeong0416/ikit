import { addWriting, MAX_WRITINGS, parseWritings, pastOf, type Writing } from '../writings';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const writing = (more: Partial<Writing> = {}): Writing => ({ kind: 'reply', of: 'd1', to: '소소리', ai: '제안 감사합니다.', mine: '안녕하세요, 하루예요.', at: 1, ...more });

test('고치지 않았거나 빈칸만 바꾼 글은 쌓지 않는다', () => {
  expect(addWriting([], writing({ mine: '제안 감사합니다.' }))).toEqual([]);
  expect(addWriting([], writing({ mine: ' 제안\n감사합니다. ' }))).toEqual([]);
  expect(addWriting([], writing({ mine: ' ' }))).toEqual([]);
  expect(addWriting([], writing())).toHaveLength(1);
});

test('같은 협찬에 다시 보내면 바꾸고, 종류마다 최근 20개만 남긴다', () => {
  const again = addWriting([writing()], writing({ mine: '다시 고친 글' }));
  expect(again.map(({ mine }) => mine)).toEqual(['다시 고친 글']);
  const caption = writing({ kind: 'caption' });
  let list = [caption];
  for (let n = 0; n < MAX_WRITINGS + 5; n += 1) list = addWriting(list, writing({ of: `d${n}`, at: n }));
  expect(list.filter(({ kind }) => kind === 'reply').map(({ at }) => at)).toEqual(Array.from({ length: MAX_WRITINGS }, (_, i) => MAX_WRITINGS + 4 - i));
  expect(list).toContain(caption);
});

test('같은 종류의 최근 세 개만 잘라서 보낸다', () => {
  const list = [1, 2, 3, 4].map((n) => writing({ of: `d${n}`, mine: `${n}`.repeat(900) }));
  expect(pastOf(list, 'reply').map(({ mine }) => [mine[0], mine.length])).toEqual([['1', 500], ['2', 500], ['3', 500]]);
  expect(pastOf(list, 'caption')).toEqual([]);
});

test('망가진 줄은 버리고 읽는다', () => {
  expect(parseWritings(JSON.stringify([writing(), null, { kind: 'reply' }]))).toEqual([writing()]);
  expect(parseWritings('{')).toEqual([]);
});
