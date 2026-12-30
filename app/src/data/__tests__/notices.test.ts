import { dismissNotificationAsync, getPresentedNotificationsAsync, scheduleNotificationAsync } from 'expo-notifications';

import { DialogView } from '../../components/Dialog';
import { moveOn, newDeal, toDeal, type SavedDeal } from '../deals';
import { DEALS } from '../example';
import { noticesOf, openKeys, toSchedule } from '../notices';
import type { Plan } from '../plans';
import { askNotices, scheduleNotices } from '../useNotices';

const mockBooked = new Map<string, object>();
const booked = () => [...mockBooked.keys()];

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));
jest.mock('../../components/Button', () => 'Button');
jest.mock('../../components/kit', () => ({ Body: 'Body', kit: {} }));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getAllScheduledNotificationsAsync: jest.fn(async () => [...mockBooked.values()]),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockBooked.delete(id);
  }),
  scheduleNotificationAsync: jest.fn(async (request: { identifier: string }) => {
    mockBooked.set(request.identifier, request);
  }),
  getPresentedNotificationsAsync: jest.fn(async () => []),
  dismissNotificationAsync: jest.fn(async () => {}),
}));

const NOW = new Date(2026, 11, 22, 8);
const saved = (part: Partial<SavedDeal>): SavedDeal => ({ ...newDeal(part.brand ?? '모노룸'), brand: '모노룸', short: part.brand ?? '모노룸', ...part });
const plan = (part: Partial<Plan>): Plan => ({ id: 's1', title: '헬스장', date: '2026-12-24', kind: null, time: null, dealId: null, ...part });

const of = (deals: Partial<SavedDeal>[], plans: Partial<Plan>[] = [], { now = NOW, done = [] as string[] } = {}) =>
  noticesOf(deals.map((one) => toDeal(saved(one), now)), plans.map(plan), (id) => done.includes(id), now);
const lines = (...args: Parameters<typeof of>) => of(...args).map(({ id, title }) => `${id} ${title}`);

test('시각이 있는 답장은 세 시간 전과 한 시간 전에 알린다', () => {
  expect(lines([{ brand: '그린데이', replyOn: '2026-12-23', replyAt: '18:00' }])).toEqual([
    '2026-12-23 15:00 그린데이에 18:00까지 답장해야 해요',
    '2026-12-23 17:00 그린데이에 18:00까지 답장해야 해요',
  ]);
  expect(lines([{ replyOn: '2026-12-23', replyAt: '12:00' }])).toEqual([
    '2026-12-23 09:00 모노룸에 12:00까지 답장해야 해요',
    '2026-12-23 11:00 모노룸에 12:00까지 답장해야 해요',
  ]);
});

test('세 시간 전이 9시보다 이르면 전날 20시에, 한 시간 전이 이르면 9시에 알린다', () => {
  const early = (replyAt: string) => lines([{ replyOn: '2026-12-24', replyAt }]);
  expect(early('11:50')).toEqual(['2026-12-23 20:00 모노룸에 내일 11:50까지 답장해야 해요', '2026-12-24 10:50 모노룸에 11:50까지 답장해야 해요']);
  expect(early('09:30')).toEqual(['2026-12-23 20:00 모노룸에 내일 09:30까지 답장해야 해요', '2026-12-24 09:00 모노룸에 09:30까지 답장해야 해요']);
  expect(early('09:00')).toEqual(['2026-12-23 20:00 모노룸에 내일 09:00까지 답장해야 해요']);
  expect(early('02:00')).toEqual(['2026-12-23 20:00 모노룸에 내일 02:00까지 답장해야 해요']);
  expect(early('00:30')).toEqual(['2026-12-23 21:30 모노룸에 내일 00:30까지 답장해야 해요']);
  expect(early('23:30').map((line) => line.slice(0, 16))).toEqual(['2026-12-24 20:30', '2026-12-24 21:30']);
});

test('날짜만 있는 답장은 그날 10시와 18시에 알린다', () => {
  expect(lines([{ replyOn: '2026-12-24' }])).toEqual(['2026-12-24 10:00 모노룸에 오늘까지 답장해야 해요', '2026-12-24 18:00 모노룸에 오늘까지 답장해야 해요']);
});

test('늦게 넣은 제안도 마감 전에 한 번은 알린다', () => {
  const left = (hour: number, minute: number, part: Partial<SavedDeal>) => of([part], [], { now: new Date(2026, 11, 24, hour, minute) }).map(({ id }) => id);
  expect(left(15, 30, { replyOn: '2026-12-24', replyAt: '18:00' })).toEqual(['2026-12-24 17:00']);
  expect(left(21, 0, { replyOn: '2026-12-25', replyAt: '11:00' })).toEqual(['2026-12-25 10:00']);
  expect(left(11, 0, { replyOn: '2026-12-24' })).toEqual(['2026-12-24 18:00']);
});

test('초안은 전날 19시와 그날 10시에 알리고, 보내면 그친다', () => {
  const deal = { stage: '제작', draftOn: '2026-12-24' } as const;
  expect(lines([deal])).toEqual(['2026-12-23 19:00 모노룸 초안을 내일까지 보내야 해요', '2026-12-24 10:00 모노룸 초안을 오늘까지 보내야 해요']);
  expect(of([{ ...deal, draftSent: true }])).toEqual([]);
  expect(of([{ ...deal, stage: '제안' }])).toEqual([]);
});

test('게시는 전날 19시와 그날 10시, 18시에 알린다', () => {
  expect(lines([{ brand: '데일리핏', stage: '제작', work: '릴스 1편', postOn: '2026-12-24' }])).toEqual([
    '2026-12-23 19:00 데일리핏 릴스를 내일까지 올려야 해요',
    '2026-12-24 10:00 데일리핏 릴스를 오늘까지 올려야 해요',
    '2026-12-24 18:00 데일리핏 릴스를 오늘까지 올려야 해요',
  ]);
});

test('완성본이 없으면 사흘 전에도 알리고, 있으면 게시했어요를 누를 때까지 올릴 날을 알린다', () => {
  const deal = saved({ id: 'd1', brand: '데일리핏', stage: '제작', work: '릴스 1편', amount: 60, postOn: '2026-12-28' });
  const posts = (one: SavedDeal) => lines([one]).filter((line) => /올/.test(line));
  expect(posts(deal)[0]).toBe('2026-12-25 19:00 데일리핏 릴스를 올릴 날이 사흘 남았어요');
  expect(posts({ ...deal, made: true })).toEqual([
    '2026-12-27 19:00 내일은 만들어 둔 데일리핏 릴스를 올릴 날이에요',
    '2026-12-28 10:00 오늘은 만들어 둔 데일리핏 릴스를 올릴 날이에요',
    '2026-12-28 18:00 오늘은 만들어 둔 데일리핏 릴스를 올릴 날이에요',
  ]);
  expect(posts(moveOn({ ...deal, made: true }, NOW))).toEqual([]);
});

test('방문은 전날 19시와 그날 9시에 가게 이름으로 알린다', () => {
  expect(lines([{ brand: '하루담 헤어', short: '하루담', stage: '방문', visitOn: '2026-12-24' }])).toEqual([
    '2026-12-23 19:00 내일 하루담 헤어에 가는 날이에요',
    '2026-12-24 09:00 오늘 하루담 헤어에 가는 날이에요',
  ]);
});

test('늦은 입금은 네 번까지 묻고, 주말이면 월요일에 묻는다', () => {
  // 2026-12-22는 화요일이다
  const pay = saved({ brand: '루미', stage: '게시', amount: 120, payOn: '2026-12-22' });
  expect(of([pay]).map(({ id, title, body }) => [id, title, body])).toEqual([
    ['2026-12-23 10:00', '루미 120만 원이 들어왔나요?', ''],
    ['2026-12-28 10:00', '루미 120만 원이 아직 안 들어왔나요?', '입금 예정일이 6일 지났어요.'],
    ['2026-12-30 10:00', '루미 120만 원이 아직 안 들어왔나요?', '입금 예정일이 8일 지났어요.'],
    ['2027-01-06 10:00', '루미 120만 원이 아직 안 들어왔나요?', '입금 예정일이 15일 지났어요.'],
  ]);
  expect(of([{ ...pay, payOn: '2026-12-25' }])[0].id).toBe('2026-12-28 10:00');
  expect(of([moveOn(pay, NOW)])).toEqual([]);
  expect(of([{ ...pay, amount: null, product: true }])).toEqual([]);
  expect(of([{ ...pay, stage: '제작' }])).toEqual([]);
});

test('입금일을 모르면 게시하고 두 주 뒤에 한 번 묻는다', () => {
  const deal = saved({ brand: '루미', stage: '제작', amount: 120 });
  expect(lines([moveOn(deal, NOW)])).toEqual(['2027-01-05 10:00 루미 입금일을 확인해 보세요']);
  expect(of([moveOn({ ...deal, amount: null, product: true }, NOW)])).toEqual([]);
});

test('직접 추가한 일정은 적은 제목으로 알리고, 시각이 있으면 조용한 시간에도 알린다', () => {
  expect(of([], [{}])).toEqual([
    { id: '2026-12-24 09:00', at: new Date(2026, 11, 24, 9), title: '헬스장', body: '', open: { kind: 'day', date: '2026-12-24' }, keys: ['s1 2026-12-24'] },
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
  expect(grouped.map(({ id }) => id)).toEqual(['2026-12-24 10:00', '2026-12-24 11:00', '2026-12-24 18:00', '2026-12-28 10:00', '2026-12-31 10:00', '2027-01-07 10:00']);
  expect(grouped[0]).toMatchObject({ title: '챙길 일이 3개 있어요', body: '그린데이 답장, 루미 입금, 촬영', open: { kind: 'home' } });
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
  expect(lines([deal], [], { now: new Date(2026, 11, 22, 19) })).toEqual([
    '2026-12-23 10:00 모노룸 게시물을 오늘까지 올려야 해요',
    '2026-12-23 18:00 모노룸 게시물을 오늘까지 올려야 해요',
  ]);
  expect(lines([deal], [{ date: '2026-12-20' }], { now: new Date(2026, 11, 23, 18) })).toEqual([]);
});

test('끝낸 협찬, 하기로 하지 않은 협찬의 게시와 입금, 예시 협찬은 알리지 않는다', () => {
  const dates = { replyOn: '2026-12-24', postOn: '2026-12-26', payOn: '2026-12-28', amount: 50 };
  expect(of([{ id: 'd1', ...dates }], [], { done: ['d1'] })).toEqual([]);
  expect(of([{ ...dates }]).map(({ id }) => id)).toEqual(['2026-12-24 10:00', '2026-12-24 18:00']);
  expect(of([{ ...dates, stage: '제작', dropped: '브랜드가 취소했어요' }])).toEqual([]);
  expect(of([{ ...dates, stage: '정산' }])).toEqual([]);
  expect(noticesOf(DEALS, [], () => false, NOW)).toEqual([]);
});

test('지웠거나 안 하기로 한 협찬에 묶은 일정은 알리지 않고, 묶인 일정은 그 협찬을 연다', () => {
  const tied = [{ dealId: 'd1' }];
  const deal = { id: 'd1', stage: '제작' } as const;
  expect(of([deal], tied)[0].open).toEqual({ kind: 'deal', id: 'd1' });
  expect(of([{ ...deal, dropped: '다른 이유예요' }], tied)).toEqual([]);
  expect(of([], tied)).toEqual([]);
  const example = noticesOf(DEALS, [plan({ dealId: DEALS[0].id })], () => false, NOW);
  expect(example.map(({ open }) => open)).toEqual([{ kind: 'day', date: '2026-12-24' }]);
});

test('달과 해를 넘겨도 날짜가 맞는다', () => {
  const now = new Date(2026, 11, 30, 12);
  expect(lines([{ stage: '게시', amount: 10, payOn: '2026-12-31' }], [], { now })[0]).toEqual('2027-01-01 10:00 모노룸 10만 원이 들어왔나요?');
  expect(lines([{ stage: '방문', visitOn: '2027-01-01' }], [], { now })[0]).toEqual('2026-12-31 19:00 내일 모노룸에 가는 날이에요');
  expect(lines([{ replyOn: '2027-03-01', replyAt: '10:00' }], [], { now })[0]).toEqual('2027-02-28 20:00 모노룸에 내일 10:00까지 답장해야 해요');
});

test('알림을 껐거나 묻지 않았거나 휴대폰에서 막혔으면 하나도 예약하지 않는다', async () => {
  const notices = of([{ replyOn: '2026-12-24' }]);
  expect(toSchedule(notices, 'on', true)).toEqual(notices);
  for (const none of [toSchedule(notices, 'off', true), toSchedule(notices, null, true), toSchedule(notices, 'on', false)]) expect(none).toEqual([]);
  await scheduleNotices(notices);
  expect(booked()).toEqual(['2026-12-24 10:00', '2026-12-24 18:00']);
  await scheduleNotices(toSchedule(notices, 'off', true));
  expect(booked()).toEqual([]);
});

test('겹쳐서 예약하면 마지막 것만 남고, 하나가 실패해도 다음 예약은 된다', async () => {
  const on = (date: string) => of([], [{ date }]);
  const first = scheduleNotices([...on('2026-12-24'), ...on('2026-12-25')]);
  await Promise.resolve();
  await Promise.all([first, scheduleNotices(on('2026-12-26')), scheduleNotices(on('2026-12-27'))]);
  expect(booked()).toEqual(['2026-12-27 09:00']);

  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  jest.mocked(scheduleNotificationAsync).mockRejectedValueOnce(new Error('실패'));
  await scheduleNotices([...on('2026-12-28'), ...on('2026-12-29')]);
  expect(booked()).toEqual(['2026-12-29 09:00']);
  warn.mockRestore();
});

test('새 알림을 먼저 넣고 남는 것을 지워서, 도중에 꺼져도 빈 때가 없다', async () => {
  const [old] = of([], [{ date: '2026-12-24' }]);
  await scheduleNotices([old]);
  let during: string[] = [];
  jest.mocked(scheduleNotificationAsync).mockImplementationOnce(async (request) => {
    during = booked();
    mockBooked.set(request.identifier!, request);
    return '';
  });
  await scheduleNotices(of([], [{ date: '2026-12-25' }]));
  expect(during).toEqual(['2026-12-24 09:00']);
  expect(booked()).toEqual(['2026-12-25 09:00']);
});

test('끝낸 일의 울린 알림만 알림창에서 치운다', async () => {
  const deals = [saved({ id: 'd1', replyOn: '2026-12-22' }), saved({ id: 'd2', replyOn: '2026-12-22' })].map((one) => toDeal(one, NOW));
  const alive = openKeys(deals, [], (id) => id === 'd1', NOW);
  const shown = (identifier: string, data: object) => ({ request: { identifier, content: { data } } });
  jest.mocked(getPresentedNotificationsAsync).mockResolvedValueOnce([
    shown('done', { keys: ['d1 답장 2026-12-22'] }),
    shown('left', { keys: ['d2 답장 2026-12-22'] }),
    shown('both', { keys: ['d1 답장 2026-12-22', 'd2 답장 2026-12-22'] }),
    shown('old', {}),
  ] as never);
  await scheduleNotices([], alive);
  expect(jest.mocked(dismissNotificationAsync).mock.calls).toEqual([['done']]);
});

test('묻는 창은 바깥을 눌러 닫으면 답으로 적지 않고, 괜찮아요를 누르면 적는다', () => {
  const answer = jest.fn();
  const onClose = jest.fn();
  // 그린 것에서 이름이 맞는 버튼을 찾아 누른다
  type Node = { props?: Record<string, unknown> } | Node[] | null | undefined | false | string;
  const press = (node: Node, name: string): void => {
    if (Array.isArray(node)) return node.forEach((one) => press(one, name));
    if (!node || typeof node === 'string' || !node.props) return;
    const { label, accessibilityLabel, onPress, children } = node.props;
    if (label === name || accessibilityLabel === name) (onPress as () => void)();
    press(children as Node, name);
  };
  const view = DialogView({ dialog: askNotices(answer), onClose }) as Node;
  press(view, '창 닫기');
  expect([onClose.mock.calls.length, answer.mock.calls]).toEqual([1, []]);
  press(view, '괜찮아요');
  press(view, '알려 주세요');
  expect(answer.mock.calls).toEqual([[false], [true]]);
});
