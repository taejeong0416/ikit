import { newDeal, type SavedDeal } from '../deals';
import { eraseAll } from '../storage';
import { addSource, loadShelf, parseShelf, type Fresh, type Said, type Sent, type Shelf } from '../sources';
import { followDeals, forgetSources, keepSaid, keepSent, runJobs, startWiki, undoChange } from '../useWiki';
import {
  addSize,
  applyEdits,
  canUndo,
  docsFor,
  linesIn,
  loadWiki,
  maxOf,
  meFor,
  NOTE_CHARS,
  notesOf,
  parseEdits,
  parseWiki,
  sweepChanges,
  summaryOf,
  undo,
  usedOf,
  whyOf,
  wikiInput,
  writeNote,
  type DocId,
  type Edit,
  type Wiki,
} from '../wiki';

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

const mockAsk = jest.fn();
let mockBusy = false;
jest.mock('../relay', () => ({
  askRelay: async (task: string, input: object, parse: (value: unknown) => unknown) => {
    const got = await mockAsk(task, input);
    return got === undefined ? { error: '연결할 수 없어요' } : { answer: parse(got) };
  },
  isAsking: () => mockBusy,
  whenIdle: () => {},
}));

const NONE = parseWiki(null);
const now = new Date(2026, 11, 31);
const said = (text: string, about: Said['about'] = 'rule', link: string | null = null): Said => ({ type: 'said', about, text, link });
const sent = (n: number, more: Partial<Sent> = {}): Sent => ({
  type: 'sent', kind: '문의', dealId: `d${n}`, brand: `브랜드${n}`, short: `브랜드${n}`, reelId: null,
  ai: `안녕하세요, 담당자님. 제안 감사합니다 ${n}.`, text: `안녕하세요, 하루입니다! 기간을 알려 주세요 ${n}. 좋은 하루 보내세요!`, asked: [], ...more,
});
const shelfOf = (...list: Fresh[]) => list.reduce((shelf: Shelf, one, i) => addSource(shelf, one, i + 1).shelf, parseShelf(null));
const lines = (wiki: Wiki, doc: DocId) => notesOf(wiki, doc).map(({ text }) => text);
// 마지막 원본으로 문서를 고친다
const learn = (wiki: Wiki, shelf: Shelf, docs: DocId[], edits: Edit[]) =>
  applyEdits(wiki, wiki, shelf.list, { source: shelf.list[0].id, at: 9, docs }, edits, 9);
const mine = (doc: DocId, ...texts: string[]) => texts.reduce((wiki, text) => writeNote(wiki, doc, null, text, 1)!, NONE);
const settle = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  mockDisk.clear();
  mockAsk.mockReset();
  mockBusy = false;
});

test('줄을 더하고 바꾸고 뺀다', () => {
  let wiki = learn(NONE, shelfOf(said('뷰티는 30만 원부터 받을래')), ['rules'], [{ do: 'add', doc: 'rules', text: '뷰티는 30만 원부터 받아요', from: [] }]);
  const id = notesOf(wiki, 'rules')[0].id;
  wiki = learn(wiki, shelfOf(said('이제 뷰티는 안 받을래')), ['rules'], [{ do: 'replace', doc: 'rules', line: id, text: '뷰티는 안 받아요', from: ['s1'] }]);
  expect(notesOf(wiki, 'rules')).toMatchObject([{ id, text: '뷰티는 안 받아요', from: ['s1'], by: 'ai' }]);
  wiki = learn(wiki, shelfOf(said('뷰티도 다시 볼래')), ['rules'], [{ do: 'remove', doc: 'rules', line: id, from: [] }]);
  expect(wiki.docs).toEqual({});
  expect(wiki.changes).toHaveLength(3);
});

test('손으로 적은 줄은 말한 것으로만 바뀐다', () => {
  const wiki = mine('brand:브랜드2', '답장이 늘 늦어요');
  const id = notesOf(wiki, 'brand:브랜드2')[0].id;
  const edits: Edit[] = [{ do: 'replace', doc: 'brand', line: id, text: '답장이 빨라요', from: ['s1'] }];
  expect(learn(wiki, shelfOf(sent(2)), ['brand:브랜드2'], edits).docs).toEqual(wiki.docs);
  expect(lines(learn(wiki, shelfOf(said('브랜드2는 이제 답장이 빨라', 'fact')), ['brand:브랜드2'], edits), 'brand:브랜드2')).toEqual(['답장이 빨라요']);
  const input = wikiInput(wiki, shelfOf(sent(2)).list, { source: 's1', docs: ['brand:브랜드2'] }, now)!;
  expect(input.docs[0]).toMatchObject({ lines: [], mine: ['답장이 늘 늦어요'] });
});

test('없는 줄, 다른 문서, 긴 글, 이미 있는 글을 적으라는 답은 버린다', () => {
  const wiki = mine('rules', '식품은 안 받아요');
  const shelf = shelfOf(said('주류도 안 받아'));
  const bad: Edit[] = [
    { do: 'replace', doc: 'rules', line: 'm99', text: '아무거나 받아요', from: ['s1'] },
    { do: 'remove', doc: 'rules', from: ['s1'] },
    { do: 'add', doc: 'me', text: '술을 안 마셔요', from: ['s1'] },
    { do: 'add', doc: 'rules', text: '가'.repeat(NOTE_CHARS + 1), from: ['s1'] },
    { do: 'add', doc: 'rules', text: '식품은 안 받아요.', from: ['s1'] },
    { do: 'add', doc: 'rules', from: ['s1'] },
  ];
  for (const one of bad) expect(learn(wiki, shelf, ['rules'], [one]).docs).toEqual(wiki.docs);
  expect(parseEdits({ edits: [{ do: '모름' }, null, { do: 'add', doc: 'rules', text: ' 주류는\n안 받아요 ', from: ['s1', 3] }] })).toEqual([{ do: 'add', doc: 'rules', line: undefined, text: '주류는 안 받아요', from: ['s1'] }]);
  expect([parseEdits(null), parseEdits({})]).toEqual([null, null]);
});

test('AI가 고치는 사이에 크리에이터가 바꾼 줄은 그대로 둔다', () => {
  const seen = learn(NONE, shelfOf(said('식품은 안 받을래')), ['rules'], [{ do: 'add', doc: 'rules', text: '식품은 안 받아요', from: [] }]);
  const id = notesOf(seen, 'rules')[0].id;
  const changed = writeNote(seen, 'rules', id, '건강식품만 안 받아요', 5)!;
  const job = { source: 's1', at: 9, docs: ['rules'] };
  const next = applyEdits(changed, seen, shelfOf(said('식품도 받을래')).list, job, [{ do: 'remove', doc: 'rules', line: id, from: [] }], 9);
  expect(lines(next, 'rules')).toEqual(['건강식품만 안 받아요']);
});

test('글 버릇은 고쳐서 보낸 글 두 개가 근거일 때만 적는다', () => {
  const habit = { do: 'add', doc: 'habit', text: "'안녕하세요, 하루입니다!'로 시작해요" } as const;
  const two = shelfOf(sent(1), sent(2));
  expect(wikiInput(NONE, shelfOf(sent(1)).list, { source: 's1', docs: ['habit:문의'] }, now)).toBeNull();
  expect(learn(NONE, two, ['habit:문의'], [{ ...habit, from: ['s2'] }]).docs).toEqual({});
  expect(learn(NONE, two, ['habit:문의'], [{ ...habit, from: ['s2', 's2', 's7'] }]).docs).toEqual({});
  const wiki = learn(NONE, two, ['habit:문의'], [{ ...habit, from: ['s2', 's1'] }]);
  expect(notesOf(wiki, 'habit:문의')).toMatchObject([{ text: habit.text, from: ['s2', 's1'] }]);
  // 고치지 않고 보낸 글과 다른 종류의 글은 근거가 아니다
  const same = sent(1, { text: sent(1).ai });
  expect(learn(NONE, shelfOf(same, sent(2)), ['habit:문의'], [{ ...habit, from: ['s1', 's2'] }]).docs).toEqual({});
  expect(learn(NONE, shelfOf(sent(1, { kind: '거절' }), sent(2)), ['habit:문의'], [{ ...habit, from: ['s1', 's2'] }]).docs).toEqual({});
});

test('글 버릇에 다른 브랜드의 이름이나 금액이 들어 있으면 버린다', () => {
  const two = shelfOf(sent(1), sent(2));
  for (const text of ['브랜드1 담당자님으로 시작해요', '80만 원을 먼저 말해요']) {
    expect(learn(NONE, two, ['habit:문의'], [{ do: 'add', doc: 'habit', text, from: ['s1', 's2'] }]).docs).toEqual({});
  }
});

test('고친 것을 되돌리면 앞 내용이 돌아온다', () => {
  const first = learn(NONE, shelfOf(said('뷰티는 30만 원부터')), ['rules'], [{ do: 'add', doc: 'rules', text: '뷰티는 30만 원부터 받아요', from: [] }]);
  const id = notesOf(first, 'rules')[0].id;
  const second = learn(first, shelfOf(said('x'), said('뷰티는 안 받을래')), ['rules'], [{ do: 'replace', doc: 'rules', line: id, text: '뷰티는 안 받아요', from: [] }]);
  // 뒤에 다시 바뀐 줄은 나중 것부터 되돌린다
  expect(second.changes.map((one) => canUndo(second, one))).toEqual([true, false]);
  const back = undo(second, second.changes[0].id);
  expect(back.docs).toEqual(first.docs);
  expect(canUndo(back, back.changes[0])).toBe(true);
  expect(undo(back, back.changes[0].id).docs).toEqual({});
});

test('크리에이터가 지운 것도 되돌리고, 자리도 돌아온다', () => {
  const wiki = mine('me', '원룸에서 찍어요', '키는 162cm예요', '강아지와 살아요');
  const gone = writeNote(wiki, 'me', notesOf(wiki, 'me')[1].id, null, 2)!;
  expect(lines(gone, 'me')).toEqual(['원룸에서 찍어요', '강아지와 살아요']);
  expect(undo(gone, gone.changes[0].id).docs).toEqual(wiki.docs);
});

test('지우거나 되돌리거나 고친 줄은 같은 원본으로 다시 적지 않는다', () => {
  const two = shelfOf(sent(1), sent(2));
  const edit: Edit = { do: 'add', doc: 'habit', text: "'좋은 하루 보내세요!'로 끝내요", from: ['s1', 's2'] };
  const wiki = learn(NONE, two, ['habit:문의'], [edit]);
  const id = notesOf(wiki, 'habit:문의')[0].id;
  const removed = writeNote(wiki, 'habit:문의', id, null, 10)!;
  const undone = undo(wiki, wiki.changes[0].id);
  for (const one of [removed, undone]) {
    expect(learn(one, two, ['habit:문의'], [edit]).docs).toEqual({});
    expect(wikiInput(one, two.list, { source: 's2', docs: ['habit:문의'] }, now)).toBeNull();
    // 새 글 하나와 지운 근거를 묶어도 적지 않고, 새 글이 두 개면 다시 적는다
    const three = addSource(two, sent(3), 11).shelf;
    expect(learn(one, three, ['habit:문의'], [{ ...edit, from: ['s3', 's1', 's2'] }]).docs).toEqual({});
    const four = addSource(three, sent(4), 12).shelf;
    expect(learn(one, four, ['habit:문의'], [{ ...edit, from: ['s4', 's3'] }]).docs).not.toEqual({});
  }
  const fixed = writeNote(wiki, 'habit:문의', id, "'고맙습니다!'로 끝내요", 10)!;
  expect(lines(learn(fixed, two, ['habit:문의'], [edit]), 'habit:문의')).toEqual(["'고맙습니다!'로 끝내요"]);
  // 지운 것을 되돌리면 그 원본도 다시 쓴다
  expect(undo(removed, removed.changes[0].id)).toMatchObject({ docs: wiki.docs, gone: [] });
});

test('문서가 꽉 차면 비서가 적은 오래된 줄을 빼고, 모두 손으로 적었으면 더하지 않는다', () => {
  const max = maxOf('rules');
  const byMe = mine('rules', ...Array.from({ length: max }, (_, i) => `기준 ${i}`));
  expect(writeNote(byMe, 'rules', null, '하나 더', 2)).toBeNull();
  const add = (text: string): Edit => ({ do: 'add', doc: 'rules', text, from: [] });
  expect(learn(byMe, shelfOf(said('하나 더')), ['rules'], [add('하나 더')]).docs).toEqual(byMe.docs);
  const some = mine('rules', ...Array.from({ length: max - 1 }, (_, i) => `기준 ${i}`));
  const full = learn(some, shelfOf(said('비서가 적은 줄')), ['rules'], [add('비서가 적은 줄')]);
  const next = learn(full, shelfOf(said('x'), said('새 줄')), ['rules'], [add('새 줄')]);
  expect(lines(next, 'rules')).toHaveLength(max);
  expect(lines(next, 'rules')).not.toContain('비서가 적은 줄');
  expect(next.changes.slice(0, 2).map(({ before, after }) => [before?.text, after?.text])).toEqual([[undefined, '새 줄'], ['비서가 적은 줄', undefined]]);
});

test('고칠 문서는 앱이 고르고, 받은 글은 보내지 않는다', () => {
  expect(docsFor(sent(1), [])).toEqual(['habit:문의', 'brand:브랜드1']);
  expect(docsFor(sent(1, { text: sent(1).ai }), [])).toEqual(['brand:브랜드1']);
  expect(docsFor(sent(1, { text: sent(1).ai, asked: ['더 짧게'] }), [])).toEqual(['habit:문의', 'brand:브랜드1']);
  expect(docsFor(sent(1, { kind: '협찬 캡션', reelId: 'r1' }), [])).toEqual(['habit:협찬 캡션']);
  expect([said('식품은 안 받아'), said('손만 나와서 좋아', 'ref'), said('원룸에서 찍어', 'fact')].flatMap((one) => docsFor(one, ['소소리']))).toEqual(['rules', 'refs', 'me']);
  expect(docsFor(said('소소리는 입금이 늘 늦어', 'fact'), ['소소리'])).toEqual(['brand:소소리']);
  const shelf = shelfOf(sent(1, { text: '브랜드1 담당자님, 80만 원이면 할게요.' }), sent(2, { asked: ['인사 넣어 줘'] }));
  const input = wikiInput(mine('rules', '식품은 안 받아요'), shelf.list, { source: 's2', docs: ['habit:문의', 'brand:브랜드2'] }, now)!;
  expect(input.docs.map(({ doc, name }) => [doc, name])).toEqual([['habit', '문의 답장'], ['brand', '브랜드2']]);
  expect(input.source).toMatchObject({ id: 's2', brand: '브랜드2', asked: ['인사 넣어 줘'] });
  expect(input.others).toEqual([{ id: 's1', ai: sent(1).ai, sent: '[브랜드] 담당자님, [금액]이면 할게요.', asked: [] }]);
  expect(JSON.stringify(input)).not.toContain('식품');
});

test('보통 쓰는 길이는 앱이 세어 적고, 크게 달라졌을 때만 바꾼다', () => {
  const long = (n: number, chars: number) => sent(n, { text: '가'.repeat(chars) });
  expect(addSize(NONE, shelfOf(long(1, 62)).list, '문의', 5)).toBe(NONE);
  const one = addSize(NONE, shelfOf(long(1, 62), long(2, 58)).list, '문의', 5);
  expect(notesOf(one, 'habit:문의')).toMatchObject([{ text: '보통 60자 안팎으로 써요', from: ['s2', 's1'], fact: true }]);
  expect(addSize(one, shelfOf(long(1, 62), long(2, 58), long(3, 70)).list, '문의', 6)).toBe(one);
  const more = addSize(one, shelfOf(long(1, 200), long(2, 200), long(3, 200)).list, '문의', 6);
  expect(lines(more, 'habit:문의')).toEqual(['보통 200자 안팎으로 써요']);
  const fixed = writeNote(one, 'habit:문의', notesOf(one, 'habit:문의')[0].id, '보통 두 줄로 써요', 7)!;
  expect(addSize(fixed, shelfOf(long(1, 200), long(2, 200)).list, '문의', 8)).toBe(fixed);
  const tags = (n: number) => sent(n, { kind: '일반 캡션', brand: '', reelId: `r${n}`, text: '니트 하나로 끝. #니트' });
  expect(lines(addSize(NONE, shelfOf(tags(1), tags(2)).list, '일반 캡션', 5), 'habit:일반 캡션')).toEqual(['보통 10자 안팎, 해시태그 1개로 써요']);
});

test('부탁마다 정한 문서와 같은 종류의 원본만 들어간다', () => {
  let wiki = mine('me', '키는 162cm예요');
  for (const [doc, text] of [['rules', '식품은 안 받아요'], ['refs', '손만 나와서 좋아요'], ['habit:문의', '짧게 써요'], ['habit:거절', '이유를 적어요'], ['brand:브랜드1', '입금이 늦어요'], ['brand:브랜드2', '친절해요']] as const) {
    wiki = writeNote(wiki, doc, null, text, 1)!;
  }
  const { list } = shelfOf(sent(1), sent(2), sent(3), sent(4, { kind: '거절' }), sent(5, { text: sent(5).ai }));
  expect(meFor(wiki, list, {})).toEqual({ self: ['m1: 키는 162cm예요'] });
  const me = meFor(wiki, list, { kind: '문의', brands: ['브랜드1', '없는 곳'] })!;
  expect(me).toMatchObject({ habit: ['m7: 짧게 써요'], brands: [{ brand: '브랜드1', lines: ['m11: 입금이 늦어요'] }], rules: undefined, refs: undefined });
  expect(me.sent!.map(({ sent: text }) => text.match(/\d/)![0])).toEqual(['3', '2']);
  expect(JSON.stringify(me)).not.toMatch(/브랜드[23]/);
  expect(meFor(wiki, list, { rules: true, refs: true })).toMatchObject({ rules: ['m3: 식품은 안 받아요'], refs: ['m5: 손만 나와서 좋아요'], habit: undefined, sent: undefined });
  expect(meFor(NONE, [], { kind: '문의', rules: true })).toBeUndefined();
});

test('참고한 줄은 보낸 것만 보여 준다', () => {
  const me = meFor(mine('me', '말투: 짧게', '강아지와 살아요'), [], {});
  expect(usedOf(me, ['m3', 'm99', 'm3', 7])).toEqual(['강아지와 살아요']);
  expect([usedOf(me, undefined), usedOf(undefined, ['m1'])]).toEqual([[], []]);
  expect(usedOf(me, ['m1'])).toEqual(['말투: 짧게']);
});

test('줄마다 근거를 적는다', () => {
  const { list } = shelfOf(sent(1), sent(2), sent(3), said('이제 뷰티는 안 받을래'));
  const note = { id: 'm1', text: '글', at: now.getTime(), by: 'ai' as const };
  expect(whyOf({ ...note, from: ['s4'] }, list)).toBe('12월 31일, "이제 뷰티는 안 받을래"라고 말했어요');
  expect(whyOf({ ...note, from: ['s1', 's2', 's3'] }, list)).toBe('12월 31일, 브랜드1, 브랜드2 등 3곳에 보낸 글 3개를 봤어요');
  expect(whyOf({ ...note, from: [], by: 'me' }, list)).toBe('12월 31일, 직접 적었어요');
  expect(whyOf({ ...note, from: ['s9'] }, list)).toBe('12월 31일');
});

test('한 번에 적은 긴 글을 버리지 않고 줄로 나눈다', () => {
  expect(linesIn(' 키는\t162cm \n\n상의는 55')).toEqual(['키는 162cm', '상의는 55']);
  expect(linesIn(`${'가'.repeat(60)}. ${'나'.repeat(60)}.`)).toHaveLength(2);
  expect(linesIn('다'.repeat(250)).map((line) => line.length)).toEqual([100, 100, 50]);
});

test('한 달이 지난 기록은 지우고, 망가진 위키는 버리고 읽는다', () => {
  const wiki = mine('me', '원룸에서 찍어요');
  expect(sweepChanges(wiki, 40 * 86400000).changes).toEqual([]);
  expect(sweepChanges(wiki, 2)).toBe(wiki);
  expect(parseWiki(JSON.parse(JSON.stringify(wiki)))).toEqual(wiki);
  const broken = { docs: { ...wiki.docs, 모름: [], rules: [{ id: 'm5' }], refs: '글' }, changes: [null, { id: 'c9', doc: 'me', at: 1, before: null, after: null }], gone: [{}] };
  expect(parseWiki(JSON.parse(JSON.stringify(broken)))).toEqual({ ...wiki, changes: [], next: 2 });
  expect([summaryOf(NONE), summaryOf(wiki)]).toEqual([expect.stringContaining('말투'), '나에 대해 1개']);
});

const deal = (id: string, more: Partial<SavedDeal> = {}): SavedDeal => ({ ...newDeal(id), brand: '소소리', short: '소소리', work: '릴스 1편', amount: 35, ...more });
const answer = (...edits: object[]) => mockAsk.mockResolvedValueOnce({ edits });

test('안 하기로 한 이유와 받은 돈은 AI를 부르지 않고 적는다', () => {
  const [offer, dropped] = [deal('d1'), deal('d1', { dropped: '금액이 안 맞아요' })];
  followDeals([], [offer]);
  expect(loadWiki().docs).toEqual({});
  followDeals([offer], [dropped]);
  expect(lines(loadWiki(), 'brand:소소리')).toEqual(['릴스 1편 35만 원 제안은 안 하기로 했어요. 이유: 금액이 안 맞아요']);
  followDeals([dropped], [offer]);
  expect(loadWiki().docs).toEqual({});
  const [posted, paid] = [deal('d1', { stage: '게시', payOn: '2027-01-12' }), deal('d1', { stage: '정산', payOn: '2027-01-15' })];
  followDeals([posted], [paid]);
  expect(lines(loadWiki(), 'brand:소소리')).toEqual(['릴스 1편, 35만 원을 2027년 1월 15일에 받았어요. 약속보다 3일 늦었어요']);
  // 금액을 고치면 같은 줄을 맞추고, 늦은 날은 그대로 둔다
  const fixed = { ...paid, amount: 40 };
  followDeals([paid], [fixed]);
  expect(lines(loadWiki(), 'brand:소소리')).toEqual(['릴스 1편, 40만 원을 2027년 1월 15일에 받았어요. 약속보다 3일 늦었어요']);
  followDeals([fixed], [{ ...fixed, brand: '소소리 비건' }]);
  expect(Object.keys(loadWiki().docs)).toEqual(['brand:소소리 비건']);
  expect(mockAsk).not.toHaveBeenCalled();
});

test('협찬을 지우면 원본과 그것만 근거로 한 줄이 지워지고, 모두 지우면 위키가 없어진다', async () => {
  const deals = [deal('d1', { stage: '정산' }), deal('d2', { brand: '온도 네일' })];
  followDeals([], deals);
  answer({ do: 'add', doc: 'brand', text: '광고 기간을 물어봤어요', from: ['s2'] });
  keepSent(sent(1, { brand: '소소리' }));
  await settle();
  answer({ do: 'add', doc: 'habit', text: '인사로 시작해요', from: ['s2', 's3'] });
  keepSent(sent(2, { brand: '온도 네일' }));
  await settle();
  expect(lines(loadWiki(), 'brand:소소리')).toHaveLength(2);
  followDeals(deals, [deals[1]]);
  expect(loadShelf().list.map(({ id }) => id)).toEqual(['s3']);
  expect(notesOf(loadWiki(), 'brand:소소리')).toEqual([]);
  expect(notesOf(loadWiki(), 'habit:문의').find(({ text }) => text === '인사로 시작해요')!.from).toEqual(['s3']);
  expect(JSON.stringify(loadWiki().changes)).not.toContain('광고 기간');
  eraseAll();
  expect([...mockDisk.keys()]).toEqual([]);
  expect(loadWiki()).toEqual(NONE);
});

test('말한 기준을 뒤에서 적고, 되돌리면 빠진다', async () => {
  answer({ do: 'add', doc: 'rules', text: '식품은 안 받아요', from: ['s1'] });
  const id = keepSaid(said('나 이제 식품은 안 받을래'), []);
  expect(loadShelf().jobs).toHaveLength(1);
  await settle();
  expect(mockAsk).toHaveBeenCalledWith('wiki', expect.objectContaining({ source: { type: 'said', id, said: '나 이제 식품은 안 받을래' } }));
  const { changes } = loadWiki();
  expect(changes).toMatchObject([{ source: id, after: { text: '식품은 안 받아요' } }]);
  expect(loadShelf().jobs).toEqual([]);
  undoChange(changes[0].id);
  expect(loadWiki()).toMatchObject({ docs: {}, changes: [] });
});

test('고칠 것이 없던 말은 남기지 않는다', async () => {
  answer();
  keepSaid(said('식품은 안 받아'), []);
  await settle();
  expect(loadShelf().list).toEqual([]);
});

test('실패한 일은 남겨 두고 다음에 켤 때 다시 한다', async () => {
  keepSaid(said('식품은 안 받아'), []);
  await settle();
  keepSaid(said('주류는 안 받아'), []);
  await settle();
  // 실패한 일이 뒤의 일을 막지 않는다
  expect(loadShelf().jobs.map(({ source }) => source)).toEqual(['s2', 's1']);
  expect(loadWiki().docs).toEqual({});
  answer({ do: 'add', doc: 'rules', text: '주류는 안 받아요', from: ['s2'] });
  answer({ do: 'add', doc: 'rules', text: '식품은 안 받아요', from: ['s1'] });
  startWiki();
  await settle();
  expect(lines(loadWiki(), 'rules')).toEqual(['주류는 안 받아요', '식품은 안 받아요']);
  expect(loadShelf().jobs).toEqual([]);
});

test('다른 부탁을 하는 동안에는 기다리고, 한 번에 하나씩 한다', async () => {
  mockBusy = true;
  keepSaid(said('식품은 안 받아'), []);
  await settle();
  expect(mockAsk).not.toHaveBeenCalled();
  mockBusy = false;
  let release = (_: object) => {};
  mockAsk.mockImplementation(() => new Promise((done) => (release = done)));
  runJobs();
  keepSaid(said('주류는 안 받아'), []);
  await settle();
  expect(mockAsk).toHaveBeenCalledTimes(1);
  release({ edits: [] });
  await settle();
  expect(mockAsk).toHaveBeenCalledTimes(2);
  release({ edits: [] });
  await settle();
});

test('적은 뒤 일을 지우기 전에 꺼져도 두 번 적지 않는다', async () => {
  answer({ do: 'add', doc: 'rules', text: '식품은 안 받아요', from: ['s1'] });
  keepSaid(said('식품은 안 받아'), []);
  const shelf = mockDisk.get('sources.json')!;
  await settle();
  mockDisk.set('sources.json', shelf);
  await runJobs();
  expect(mockAsk).toHaveBeenCalledTimes(1);
  expect(lines(loadWiki(), 'rules')).toEqual(['식품은 안 받아요']);
  expect(loadShelf().jobs).toEqual([]);
});

test('답을 기다리는 사이에 지운 것은 다시 적지 않는다', async () => {
  let release = (_: object) => {};
  const edits = { edits: [{ do: 'add', doc: 'brand', text: '기간을 물어봤어요', from: ['s1'] }] };
  for (const erase of [eraseAll, () => forgetSources(['s1']), () => followDeals([deal('d1', { brand: '브랜드1' })], [])]) {
    mockDisk.clear();
    mockAsk.mockImplementation(() => new Promise((done) => (release = done)));
    keepSent(sent(1));
    await settle();
    erase();
    release(edits);
    await settle();
    expect(loadWiki().docs).toEqual({});
    expect(loadShelf()).toMatchObject({ list: [], jobs: [] });
  }
});

test('다른 부탁이 모두 끝나야 밀린 일을 하게 알리고, 실패해도 알린다', async () => {
  // 주소와 암호는 파일을 읽을 때 정해진다
  process.env.EXPO_PUBLIC_CHAT_URL = 'https://relay';
  process.env.EXPO_PUBLIC_CHAT_KEY = 'key';
  const { askRelay, isAsking, whenIdle } = jest.requireActual<typeof import('../relay')>('../relay');
  const release: (() => void)[] = [];
  global.fetch = jest.fn(() => new Promise((_, fail) => release.push(() => fail(new Error('offline'))))) as typeof fetch;
  const idle = jest.fn();
  whenIdle(idle);
  const read = (value: unknown) => value as object;
  const wiki = askRelay('wiki', {}, read);
  expect(isAsking()).toBe(false);
  const asks = [askRelay('assistant', {}, read), askRelay('chat', {}, read)];
  release[0]();
  release[1]();
  await Promise.all([wiki, asks[0]]);
  await settle();
  expect([isAsking(), idle.mock.calls.length]).toEqual([true, 0]);
  release[2]();
  expect(await asks[1]).toHaveProperty('error');
  await settle();
  expect([isAsking(), idle.mock.calls.length]).toEqual([false, 1]);
});
