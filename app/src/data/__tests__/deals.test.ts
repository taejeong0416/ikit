import { DATE_OF, dropReasons, moveOn, newDeal, parseFound, parseSaved, pastPay, STAGES, tidyDeal, toDeal, type Found, type SavedDeal } from '../deals';
import { feeOf } from '../example';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const now = new Date(2026, 11, 24, 22);
const found = (more: object = {}): Found =>
  parseFound({ brand: '소소리', short: '소소리', stage: '제안', work: '릴스 1편', asks: [], facts: [], phrases: [], banned: [], scenes: [], ...more })!;
const saved = (more: object = {}): SavedDeal => ({ ...found(more), id: 'd1', original: '글', sent: null, dropped: null, made: false });

test('브랜드나 단계를 모르는 답은 버린다', () => {
  expect(parseFound(undefined)).toBeNull();
  expect(parseFound({ brand: ' ', stage: '제안' })).toBeNull();
  expect(parseFound({ brand: '소소리', stage: '협의' })).toBeNull();
});

test('없는 날짜와 틀린 시각, 빈 글은 비운다', () => {
  const deal = found({ postOn: '2026-02-30', payOn: '다음 주', replyOn: '2026-12-26', replyAt: '25:00', amount: 0, asks: ['기간', '', 3] });
  expect(deal).toMatchObject({ postOn: null, payOn: null, replyOn: '2026-12-26', replyAt: null, amount: null, asks: ['기간'] });
});

test('금액을 모르는 것과 제품만 받는 것을 나눈다', () => {
  const fee = (more: object) => feeOf(toDeal(found(more), now));
  expect([fee({ amount: 35 }), fee({ product: true }), fee({})]).toEqual(['35만 원', '제품 제공', '금액 모름']);
});

test('마감은 오늘부터 센 날짜로 적는다', () => {
  const due = (more: object) => toDeal(found(more), now).due;
  expect(due({ replyOn: '2026-12-24', replyAt: '18:00' })).toBe('오늘 18:00까지 답장');
  expect(due({ replyOn: '2026-12-25' })).toBe('내일까지 답장');
  expect(due({})).toBe('답장 기한이 안 적혀 있어요');
  expect(due({ stage: '제작', postOn: '2027-01-02' })).toBe('1월 2일까지 게시');
  expect(due({ stage: '게시', payOn: '2027-01-15' })).toBe('1월 15일 입금 예정');
  expect(toDeal(found({ stage: '제작', postOn: '2027-01-02' }), now).postIn).toBe(9);
  expect(toDeal(found({ stage: '제작', postOn: '2026-12-23' }), now).postIn).toBe(-1);
});

test('만들기로 한 협찬에만 편집할 때 지킬 것이 붙는다', () => {
  expect(toDeal(found({ phrases: ['촉촉'] }), now).reelGuide).toBeUndefined();
  expect(toDeal(found({ stage: '제작', phrases: ['촉촉'] }), now).reelGuide).toEqual({ phrases: ['촉촉'], banned: [], scenes: [] });
});

test('다음 단계로 옮기고 입금일은 들어온 날로 적는다', () => {
  const steps = ['제안', '제작', '게시', '정산'];
  let deal = saved({ payOn: '2027-01-15' });
  for (const stage of steps) {
    expect(deal.stage).toBe(stage);
    deal = moveOn(deal, now);
  }
  expect(deal).toMatchObject({ stage: '정산', payOn: '2026-12-24' });
});

test('저장한 협찬을 그대로 읽고 망가진 것은 버린다', () => {
  const deal = saved({ amount: 35, replyOn: '2026-12-26' });
  expect(parseSaved(JSON.stringify([deal, { brand: '소소리' }]))).toEqual([deal]);
  expect(parseSaved('{')).toEqual([]);
});

test('완성본을 만든 협찬을 저장해 두고 다시 읽는다', () => {
  expect(parseSaved(JSON.stringify([{ ...saved(), made: true }]))[0].made).toBe(true);
});

test('안 하기로 한 이유를 저장하고, 없던 때에 저장한 협찬도 읽는다', () => {
  const [why] = dropReasons(false);
  expect(toDeal(parseSaved(JSON.stringify([{ ...saved(), dropped: why }]))[0], now).dropped).toBe(why);
  const { dropped, made, ...before } = saved();
  expect(parseSaved(JSON.stringify([before]))).toEqual([{ ...before, dropped, made }]);
  expect(toDeal(saved(), now).dropped).toBeUndefined();
  expect(dropReasons(true).filter((one) => !dropReasons(false).includes(one))).toEqual(['답이 없어요']);
});

test('하기로 한 내 협찬 가운데 만들 것이 겹치는 것만 최근 순으로 고른다', () => {
  const deal = (id: string, more: object) => ({ ...toDeal({ ...saved({ stage: '정산', amount: 40, ...more }), id }, now) });
  const offer = deal('new', { stage: '제안', work: '릴스 1편, 스토리 1개' });
  const list = [
    offer,
    deal('old', { payOn: '2026-10-01' }),
    deal('recent', { payOn: '2026-12-01', work: '스토리 3장' }),
    deal('blog', { work: '블로그 1편' }),
    deal('free', { amount: null, product: true }),
    deal('asked', { stage: '제안' }),
    deal('making', { stage: '제작', postOn: '2026-12-28' }),
    deal('older', { payOn: '2026-08-01' }),
    { ...deal('example', { payOn: '2026-12-20' }), own: undefined },
  ];
  expect(pastPay(offer, list).map(({ id }) => id)).toEqual(['making', 'recent', 'old']);
  expect(pastPay({ ...offer, work: '할 일을 아직 몰라요' }, list)).toEqual([]);
});

test('직접 적은 협찬은 단계에 맞는 날짜로 들어간다', () => {
  const blank = newDeal('d2');
  const due = STAGES.map((stage) => {
    const deal = tidyDeal({ ...blank, brand: ' 소소리 ', stage, [DATE_OF[stage].key]: '2026-12-25' }, blank);
    expect(parseSaved(JSON.stringify([deal]))).toEqual([deal]);
    return toDeal(deal, now).due;
  });
  expect(due).toEqual(['내일까지 답장', '내일 방문', '내일까지 게시', '내일 입금 예정', '내일 입금']);
  const written = toDeal(tidyDeal({ ...blank, brand: ' 소소리 ', amount: 35, work: '릴스 1편' }, blank), now);
  expect(written).toMatchObject({ brand: '소소리', short: '소소리', source: '직접 적음', amount: 35, work: '릴스 1편' });
  // 비워 둔 칸에는 안내를 보여 주고 저장하지는 않는다
  const empty = tidyDeal({ ...blank, brand: '소소리' }, blank);
  expect([empty.work, toDeal(empty, now).work]).toEqual(['', '할 일을 아직 몰라요']);
});

test('협찬을 고쳐도 받은 글에서 찾은 것은 남는다', () => {
  const before = saved({ brand: '소소리 코스메틱', replyOn: '2026-12-26', replyAt: '18:00', facts: ['원고료 35만 원'], product: true });
  const same = tidyDeal({ ...before, amount: 40 }, before);
  expect(same).toMatchObject({ short: '소소리', replyAt: '18:00', facts: ['원고료 35만 원'], product: false });
  const moved = tidyDeal({ ...before, brand: '다온', replyOn: '2026-12-27' }, before);
  expect(moved).toMatchObject({ short: '다온', replyAt: null });
});
