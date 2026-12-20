import { dayFrom, DEALS } from '../example';

test('예시 날짜는 오늘을 기준으로 달을 넘겨 계산한다', () => {
  const now = new Date(2026, 11, 25, 23, 30);
  expect([dayFrom(0, now), dayFrom(11, now), dayFrom(-25, now)]).toEqual(['12월 25일', '1월 5일', '11월 30일']);
});

test('릴스 가이드는 제작 단계 협찬에만 있다', () => {
  expect(DEALS.filter((deal) => deal.reelGuide).map((deal) => [deal.id, deal.stage])).toEqual([['dailyfit', '제작']]);
});
