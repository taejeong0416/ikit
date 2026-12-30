import { cancelAllScheduledNotificationsAsync, scheduleNotificationAsync } from 'expo-notifications';

import { newDeal, toDeal, type SavedDeal } from '../deals';
import { DEALS } from '../example';
import { noticesOf, toSchedule } from '../notices';
import type { Plan } from '../plans';
import { scheduleNotices } from '../useNotices';

const mockBooked: string[] = [];

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    mockBooked.length = 0;
  }),
  scheduleNotificationAsync: jest.fn(async ({ identifier }: { identifier: string }) => {
    mockBooked.push(identifier);
  }),
}));

const NOW = new Date(2026, 11, 22, 8);
const saved = (part: Partial<SavedDeal>): SavedDeal => ({ ...newDeal(part.brand ?? '모노룸'), brand: '모노룸', short: part.brand ?? '모노룸', ...part });
const plan = (part: Partial<Plan>): Plan => ({ id: 's1', title: '헬스장', date: '2026-12-24', kind: null, time: null, dealId: null, ...part });

const of = (deals: Partial<SavedDeal>[], plans: Partial<Plan>[] = [], { now = NOW, done = [] as string[] } = {}) =>
  noticesOf(deals.map((one) => toDeal(saved(one), now)), plans.map(plan), (id) => done.includes(id), now);
const lines = (...args: Parameters<typeof of>) => of(...args).map(({ id, title }) => `${id} ${title}`);

test('시각이 있는 답장은 세 시간 전에 알린다', () => {
  expect(lines([{ brand: '그린데이', replyOn: '2026-12-23', replyAt: '18:00' }])).toEqual(['2026-12-23 15:00 그린데이에 18:00까지 답장해야 해요']);
  expect(lines([{ replyOn: '2026-12-23', replyAt: '12:00' }])).toEqual(['2026-12-23 09:00 모노룸에 12:00까지 답장해야 해요']);
});

test('세 시간 전이 조용한 시간이면 전날 20시에 알린다', () => {
  const early = (replyAt: string) => lines([{ replyOn: '2026-12-24', replyAt }]);
  expect(early('11:50')).toEqual(['2026-12-23 20:00 모노룸에 내일 11:50까지 답장해야 해요']);
  expect(early('02:00')).toEqual(['2026-12-23 20:00 모노룸에 내일 02:00까지 답장해야 해요']);
  expect(early('00:30')).toEqual(['2026-12-23 21:30 모노룸에 내일 00:30까지 답장해야 해요']);
});

test('날짜만 있는 답장은 그날 10시에 알린다', () => {
  expect(lines([{ replyOn: '2026-12-24' }])).toEqual(['2026-12-24 10:00 모노룸에 오늘까지 답장해야 해요']);
});

test('게시는 전날 19시와 그날 10시에 알린다', () => {
  expect(lines([{ brand: '데일리핏', stage: '제작', work: '릴스 1편', postOn: '2026-12-24' }])).toEqual([
    '2026-12-23 19:00 데일리핏 릴스를 내일까지 올려야 해요',
    '2026-12-24 10:00 데일리핏 릴스를 오늘까지 올려야 해요',
  ]);
});

test('방문은 전날 19시에 가게 이름으로 알린다', () => {
  expect(lines([{ brand: '하루담 헤어', short: '하루담', stage: '방문', visitOn: '2026-12-24' }])).toEqual(['2026-12-23 19:00 내일 하루담 헤어에 가는 날이에요']);
});

test('입금은 예정일 다음 날 10시에 묻고, 제품만 받으면 묻지 않는다', () => {
  const pay = { brand: '루미', stage: '게시', payOn: '2026-12-24' } as const;
  expect(lines([{ ...pay, amount: 120 }])).toEqual(['2026-12-25 10:00 루미 120만 원이 들어왔나요?']);
  expect(lines([{ ...pay, product: true }])).toEqual([]);
});

test('직접 추가한 일정은 적은 제목으로 알리고, 시각이 있으면 조용한 시간에도 알린다', () => {
  expect(of([], [{}])).toEqual([
    { id: '2026-12-24 09:00', at: new Date(2026, 11, 24, 9), title: '헬스장', body: '', open: { kind: 'day', date: '2026-12-24' } },
  ]);
  const timed = (time: string) => of([], [{ time }]).map(({ id, body }) => [id, body]);
  expect(timed('18:00')).toEqual([['2026-12-24 17:00', '오늘 18:00']]);
  expect(timed('07:30')).toEqual([['2026-12-24 06:30', '오늘 07:30']]);
  expect(timed('00:30')).toEqual([['2026-12-23 23:30', '내일 00:30']]);
});

test('받침에 맞는 조사를 붙인다', () => {
  const post = (work: string) => of([{ stage: '제작', work, postOn: '2026-12-22' }])[0].title;
  expect(post('피드 1개, 릴스 1편')).toBe('모노룸 피드를 오늘까지 올려야 해요');
  expect(post('스토리 3장')).toBe('모노룸 스토리를 오늘까지 올려야 해요');
  expect(post('')).toBe('모노룸 게시물을 오늘까지 올려야 해요');
  expect(of([{ stage: '게시', payOn: '2026-12-24' }])[0].title).toBe('모노룸 협찬비가 들어왔나요?');
});

test('같은 시각의 알림은 하나로 묶어 홈을 연다', () => {
  const grouped = of(
    [{ brand: '그린데이', replyOn: '2026-12-24' }, { brand: '루미', stage: '게시', amount: 120, payOn: '2026-12-23' }],
    [{ title: '촬영', time: '11:00' }, { title: '병원', time: '12:00' }],
  );
  expect(grouped.map(({ id }) => id)).toEqual(['2026-12-24 10:00', '2026-12-24 11:00']);
  expect(grouped[0]).toMatchObject({ title: '챙길 일이 3개 있어요', body: '그린데이, 루미, 촬영', open: { kind: 'home' } });
});

test('하나뿐인 협찬 알림은 그 협찬을 연다', () => {
  expect(of([{ id: 'd1', replyOn: '2026-12-24' }])[0].open).toEqual({ kind: 'deal', id: 'd1' });
});

test('가까운 것부터 50개만 남긴다', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, title: `${60 - i}`, date: '2027-01-01', time: `${String(23 - Math.floor(i / 6)).padStart(2, '0')}:${50 - (i % 6) * 10 || '00'}` }));
  const left = of([], many);
  expect(left).toHaveLength(50);
  expect([left[0].title, left[49].title]).toEqual(['1', '50']);
});

test('지난 시각과 지금은 빠진다', () => {
  const deal = { stage: '제작', postOn: '2026-12-23' } as const;
  expect(lines([deal], [], { now: new Date(2026, 11, 22, 19) })).toEqual(['2026-12-23 10:00 모노룸 게시물을 오늘까지 올려야 해요']);
  expect(lines([deal], [{ date: '2026-12-20' }], { now: new Date(2026, 11, 23, 11) })).toEqual([]);
});

test('끝낸 협찬, 하기로 하지 않은 협찬의 게시와 입금, 예시 협찬은 알리지 않는다', () => {
  const dates = { replyOn: '2026-12-24', postOn: '2026-12-26', payOn: '2026-12-28', amount: 50 };
  expect(of([{ id: 'd1', ...dates }], [], { done: ['d1'] })).toEqual([]);
  expect(of([{ ...dates }]).map(({ id }) => id)).toEqual(['2026-12-24 10:00']);
  expect(of([{ id: 'd1', ...dates, stage: '제작' }], [], { done: ['d1'] }).map(({ id }) => id)).toEqual(['2026-12-29 10:00']);
  expect(of([{ ...dates, stage: '정산' }])).toEqual([]);
  expect(noticesOf(DEALS, [], () => false, NOW)).toEqual([]);
});

test('달과 해를 넘겨도 날짜가 맞는다', () => {
  const now = new Date(2026, 11, 30, 12);
  expect(lines([{ stage: '게시', amount: 10, payOn: '2026-12-31' }], [], { now })).toEqual(['2027-01-01 10:00 모노룸 10만 원이 들어왔나요?']);
  expect(lines([{ stage: '방문', visitOn: '2027-01-01' }], [], { now })).toEqual(['2026-12-31 19:00 내일 모노룸에 가는 날이에요']);
  expect(lines([{ replyOn: '2027-03-01', replyAt: '10:00' }], [], { now })).toEqual(['2027-02-28 20:00 모노룸에 내일 10:00까지 답장해야 해요']);
});

test('알림을 껐거나 묻지 않았거나 휴대폰에서 막혔으면 하나도 예약하지 않는다', async () => {
  const notices = of([{ replyOn: '2026-12-24' }]);
  expect(toSchedule(notices, 'on', true)).toEqual(notices);
  for (const none of [toSchedule(notices, 'off', true), toSchedule(notices, null, true), toSchedule(notices, 'on', false)]) expect(none).toEqual([]);
  await scheduleNotices(notices);
  expect(mockBooked).toEqual(['2026-12-24 10:00']);
  await scheduleNotices(toSchedule(notices, 'off', true));
  expect(mockBooked).toEqual([]);
});

test('겹쳐서 예약하면 마지막 것만 남고, 하나가 실패해도 다음 예약은 된다', async () => {
  const on = (date: string) => of([], [{ date }]);
  jest.mocked(cancelAllScheduledNotificationsAsync).mockClear();
  const first = scheduleNotices([...on('2026-12-24'), ...on('2026-12-25')]);
  await Promise.resolve();
  await Promise.all([first, scheduleNotices(on('2026-12-26')), scheduleNotices(on('2026-12-27'))]);
  expect(mockBooked).toEqual(['2026-12-27 09:00']);
  expect(cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(2);

  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(scheduleNotificationAsync).mockRejectedValueOnce(new Error('실패'));
  await scheduleNotices(on('2026-12-28'));
  await scheduleNotices(on('2026-12-29'));
  expect(mockBooked).toEqual(['2026-12-29 09:00']);
  warn.mockRestore();
});
