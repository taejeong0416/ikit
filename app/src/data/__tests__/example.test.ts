import { dayFrom, DEALS, expectedIncome, todayTasks } from '../example';

test('예시 날짜는 오늘을 기준으로 달을 넘겨 계산한다', () => {
  const now = new Date(2026, 11, 25, 23, 30);
  expect([dayFrom(0, now), dayFrom(11, now), dayFrom(-25, now)]).toEqual(['12월 25일', '1월 5일', '11월 30일']);
});

test('릴스 가이드는 제작 단계 협찬에만 있다', () => {
  expect(DEALS.filter((deal) => deal.reelGuide).map((deal) => [deal.id, deal.stage])).toEqual([['dailyfit', '제작']]);
});

test('받을 돈은 만들거나 올린 협찬의 원고료만 더한다', () => {
  expect(expectedIncome()).toBe(180);
});

test('끝낸 일은 빠지고 칭찬 답장은 모두 보내야 끝난다', () => {
  const ids = (...done: string[]) => todayTasks((id) => done.includes(id)).map((task) => task.id);
  expect(ids()).toEqual(['offer', 'reel', 'fee', 'praise']);
  expect(ids('greenday', 'p1')).toEqual(['reel', 'fee', 'praise']);
  expect(ids('greenday', 'dailyfit', 'monoroom', 'p1', 'p2')).toEqual([]);
});
