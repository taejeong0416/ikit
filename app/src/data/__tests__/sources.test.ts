import { addJob, addSource, dropSources, mask, MAX_SENT, parseShelf, sentOf, sourcesOf, sweepSources, type Sent, type Shelf } from '../sources';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const EMPTY = parseShelf(null);
const letter = (more: Partial<Sent> = {}): Sent => ({
  type: 'sent', kind: '문의', dealId: 'd1', brand: '소소리', short: '소소리', reelId: null,
  ai: '제안 감사합니다.', text: '안녕하세요, 하루예요.', asked: [], ...more,
});
const put = (shelf: Shelf, one: Sent, at = 1) => addSource(shelf, one, at).shelf;

test('같은 답장은 여러 번 공유해도 한 번만 쌓는다', () => {
  const one = put(EMPTY, letter());
  expect(addSource(one, letter({ text: ' 안녕하세요,\n하루예요. ' }), 2)).toEqual({ shelf: one, id: null });
  expect(addSource(one, letter({ ai: '다른 초안', text: '안녕하세요, 하루예요.' }), 2).id).toBeNull();
  expect(addSource(EMPTY, letter({ text: ' ' }), 2).id).toBeNull();
});

test('같은 초안을 더 고쳐 보내면 마지막 글만 남기고, 같은 협찬의 다른 답장은 따로 쌓는다', () => {
  const one = put(EMPTY, letter());
  const again = addSource(one, letter({ text: '안녕하세요, 하루입니다!' }), 5);
  expect(again.id).toBe('s1');
  expect(again.shelf.list).toMatchObject([{ id: 's1', at: 5, text: '안녕하세요, 하루입니다!' }]);
  expect(put(one, letter({ kind: '수락', ai: '좋아요.', text: '할게요.' })).list.map(({ id }) => id)).toEqual(['s2', 's1']);
});

test('캡션은 릴스마다 하나만 남긴다', () => {
  const caption = (ai: string, text: string, reelId = 'r1') => letter({ kind: '일반 캡션', dealId: null, brand: '', short: '', reelId, ai, text });
  const shelf = put(put(put(EMPTY, caption('초안', '올린 글')), caption('다시 쓴 초안', '다시 올린 글')), caption('초안', '올린 글', 'r2'));
  expect(shelf.list.map((one) => 'text' in one && one.text)).toEqual(['올린 글', '다시 올린 글']);
});

test('종류마다 최근 글만 남기고, 근거인 글과 배우지 않은 글은 지우지 않는다', () => {
  let shelf = EMPTY;
  for (let n = 1; n <= MAX_SENT + 5; n += 1) shelf = put(shelf, letter({ dealId: `d${n}`, text: `글 ${n}`, ai: `초안 ${n}` }), n);
  shelf = addSource(shelf, { type: 'said', about: 'fact', text: '원룸에서 찍어', link: null }, 90).shelf;
  shelf = addSource(shelf, { type: 'said', about: 'rule', text: '식품은 안 받아', link: null }, 91).shelf;
  shelf = addJob(shelf, { source: 's2', at: 2, docs: ['brand:소소리'] });
  const kept = sweepSources(shelf, new Set(['s1', 's26'])).list.map(({ id }) => id);
  expect(kept).toHaveLength(MAX_SENT + 3);
  expect(kept).toEqual(expect.arrayContaining(['s1', 's2', 's26']));
  expect(kept).not.toContain('s27');
  expect(kept).not.toContain('s3');
});

test('지우는 협찬의 원본을 고르고, 원본을 지우면 할 일도 지운다', () => {
  let shelf = put(put(put(EMPTY, letter()), letter({ dealId: 'd2', text: '다른 협찬' })), letter({ dealId: null, text: '협찬을 넣기 전' }));
  shelf = addJob(shelf, { source: 's1', at: 1, docs: ['brand:소소리'] });
  expect(sourcesOf(shelf, 'd1', '소소리', false)).toEqual(['s1']);
  expect(sourcesOf(shelf, 'd1', '소소리', true)).toEqual(['s3', 's1']);
  expect(dropSources(shelf, ['s1'])).toMatchObject({ jobs: [], list: [{ id: 's3' }, { id: 's2' }] });
});

test('고쳐서 보낸 같은 종류의 글을 앞에 둔다', () => {
  let shelf = put(EMPTY, letter({ text: '손으로 고침' }));
  shelf = put(shelf, letter({ dealId: 'd2', ai: '말로 고침', text: '말로 고침', asked: ['더 짧게'] }));
  shelf = put(shelf, letter({ dealId: 'd3', ai: '그대로', text: '그대로' }));
  shelf = put(shelf, letter({ dealId: 'd4', kind: '거절' }));
  expect(sentOf(shelf.list, '문의').map(({ text }) => text)).toEqual(['말로 고침', '손으로 고침', '그대로']);
});

test('다른 일에 옮겨지지 않게 브랜드와 금액과 날짜를 가린다', () => {
  const of = { brand: '모노룸 니트', short: '모노룸' };
  expect(mask('모노룸 니트 담당자님, 80만 원이면 1월 4일까지 할게요. 모노룸 좋아요.', of)).toBe('[브랜드] 담당자님, [금액]이면 [날짜]까지 할게요. [브랜드] 좋아요.');
  expect(mask('1,200,000원과 30만에 해시태그 3개', { brand: '', short: '' })).toBe('[금액]과 [금액]에 해시태그 3개');
});

test('망가진 원본과 원본이 없는 할 일은 버리고 읽는다', () => {
  const shelf = addJob(put(EMPTY, letter()), { source: 's1', at: 1, docs: ['brand:소소리'] });
  const broken = { ...shelf, list: [...shelf.list, null, { type: 'sent', id: 's9', at: 1 }, { type: '모름', id: 's8', at: 1 }], jobs: [...shelf.jobs, { source: 's9', at: 1, docs: [] }] };
  expect(parseShelf(JSON.parse(JSON.stringify(broken)))).toEqual(shelf);
  expect(parseShelf({ list: shelf.list }).next).toBe(2);
});
