import { moveOn, parseFound, parseSaved, toDeal, type Found, type SavedDeal } from '../deals';
import { feeOf } from '../example';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

const now = new Date(2026, 11, 24, 22);
const found = (more: object = {}): Found =>
  parseFound({ brand: '소소리', short: '소소리', stage: '제안', work: '릴스 1편', asks: [], facts: [], phrases: [], banned: [], scenes: [], ...more })!;
const saved = (more: object = {}): SavedDeal => ({ ...found(more), id: 'd1', original: '글', sent: null });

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
