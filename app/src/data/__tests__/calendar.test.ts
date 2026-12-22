import { dealEvents, eventsOn, monthCells } from '../calendar';

test('달의 첫 주는 요일만큼 비운다', () => {
  const december = monthCells(2026, 11);
  expect(december.slice(0, 3)).toEqual([null, null, 1]);
  expect(december.at(-1)).toBe(31);
  expect(monthCells(2028, 1).filter((day) => day !== null)).toHaveLength(29);
});

const names = (date: Date, now: Date, ...done: string[]) =>
  eventsOn(dealEvents((id) => done.includes(id), now), date).map(({ deal, kind }) => `${deal.short} ${kind}`);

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

test('끝낸 답장과 게시는 빠진다', () => {
  const now = new Date(2026, 11, 22);
  expect(names(new Date(2026, 11, 23), now, 'monoroom', 'dailyfit')).toEqual([]);
});
