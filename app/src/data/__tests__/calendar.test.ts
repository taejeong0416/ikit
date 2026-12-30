import { dayTitle, dealEvents, entriesOn, eventsOn, firstDay, fit, monthCells } from '../calendar';
import { DEALS, type Deal } from '../example';
import type { Plan } from '../plans';

jest.mock('expo-file-system', () => ({ Directory: class {}, File: class {}, Paths: {} }));

test('달의 첫 주는 요일만큼 비운다', () => {
  const december = monthCells(2026, 11);
  expect(december.slice(0, 3)).toEqual([null, null, 1]);
  expect(december.at(-1)).toBe(31);
  expect(monthCells(2028, 1).filter((day) => day !== null)).toHaveLength(29);
});

const names = (date: Date, now: Date, ...done: string[]) =>
  eventsOn(dealEvents(DEALS, (id) => done.includes(id), now), date).map(({ deal, kind }) => `${deal.short} ${kind}`);

test('날짜마다 그날의 협찬 일정이 나온다', () => {
  const now = new Date(2026, 11, 22, 21);
  expect(names(new Date(2026, 11, 22), now)).toEqual(['그린데이 답장']);
  expect(names(new Date(2026, 11, 23), now)).toEqual(['모노룸 답장', '데일리핏 게시']);
  expect(names(new Date(2026, 11, 17), now)).toEqual(['오롯 입금']);
  expect(names(new Date(2026, 11, 24), now)).toEqual([]);
});

test('달을 넘긴 일정은 다음 달 날짜에 나온다', () => {
  const now = new Date(2026, 11, 28);
  expect(names(new Date(2027, 0, 3), now)).toEqual(['하루담 방문']);
  expect(names(new Date(2027, 0, 4), now)).toEqual(['루미 입금']);
});

test('끝낸 답장은 빠지고, 게시는 완성본을 만들어도 남는다', () => {
  const now = new Date(2026, 11, 22);
  expect(names(new Date(2026, 11, 23), now, 'monoroom', 'dailyfit')).toEqual(['데일리핏 게시']);
  const deal: Deal = { ...DEALS[0], stage: '제작', postIn: 1, draftIn: 0, made: true };
  const kinds = (one: Deal) => dealEvents([one], () => false, now).map(({ kind }) => kind).filter((kind) => kind !== '입금');
  expect(kinds(deal)).toEqual(['초안', '게시']);
  expect(kinds({ ...deal, draftSent: true })).toEqual(['게시']);
  expect(kinds({ ...deal, stage: '게시' })).toEqual([]);
});

const plan = (id: string, date: string, time: string | null = null): Plan => ({ id, title: id, date, kind: null, time, dealId: null });

test('그날의 협찬과 직접 추가한 일정이 시간 순서로 모두 나온다', () => {
  const now = new Date(2026, 11, 22, 21);
  const plans = [plan('종일', '2026-12-23'), plan('저녁', '2026-12-23', '18:00'), plan('아침', '2026-12-23', '09:00'), plan('다음 날', '2026-12-24')];
  const on = (date: Date) =>
    entriesOn(dealEvents(DEALS, () => false, now), plans, date).map(({ event, plan: own }) => (own ? own.title : event.deal.short));
  expect(on(new Date(2026, 11, 23))).toEqual(['아침', '모노룸', '저녁', '데일리핏', '종일']);
  expect(on(new Date(2026, 11, 24))).toEqual(['다음 날']);
  expect(on(new Date(2026, 11, 26))).toEqual([]);
});

test('달을 옮기면 1일을, 이번 달로 돌아오면 오늘을 고른다', () => {
  const now = new Date(2026, 11, 23, 21);
  expect(firstDay(new Date(2026, 12, 1), now)).toEqual(new Date(2027, 0, 1));
  expect(firstDay(new Date(2025, 11, 1), now)).toEqual(new Date(2025, 11, 1));
  expect(firstDay(new Date(2026, 11, 1), now)).toEqual(new Date(2026, 11, 23));
});

test('칸에 넘치는 일정은 개수로 줄인다', () => {
  expect(fit(['가', '나'], 2)).toEqual({ shown: ['가', '나'], more: 0 });
  expect(fit(['가', '나', '다'], 2)).toEqual({ shown: ['가'], more: 2 });
  expect(fit([], 2)).toEqual({ shown: [], more: 0 });
});

test('날짜에 요일을 붙여 적는다', () => {
  expect(dayTitle(new Date(2026, 11, 23))).toBe('12월 23일 수요일');
});

test('아직 하기로 하지 않은 협찬은 답장만 나온다', () => {
  const now = new Date(2026, 11, 22);
  const offer: Deal = { ...DEALS[0], replyIn: 0, postIn: 2, payIn: 5 };
  const kinds = (deal: Deal) => dealEvents([deal], () => false, now).map(({ kind }) => kind);
  expect(kinds(offer)).toEqual(['답장']);
  expect(kinds({ ...offer, stage: '제작' })).toEqual(['게시', '입금']);
});
