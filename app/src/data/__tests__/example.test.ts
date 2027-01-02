import { dayFrom, DEALS, feeOf, monthPay, sumOf, waitingPay } from '../example';

test('예시 날짜는 오늘을 기준으로 달을 넘겨 계산한다', () => {
  const now = new Date(2026, 11, 25, 23, 30);
  expect([dayFrom(0, now), dayFrom(11, now), dayFrom(-25, now)]).toEqual(['12월 25일', '1월 5일', '11월 30일']);
});

test('릴스 가이드는 제작 단계 협찬에만 있다', () => {
  expect(DEALS.filter((deal) => deal.reelGuide).map((deal) => [deal.id, deal.stage])).toEqual([['dailyfit', '제작']]);
});

test('받을 돈은 만들거나 올린 협찬의 원고료만 더한다', () => {
  expect(sumOf(waitingPay(DEALS))).toBe(180);
});

test('금액을 더해도 소수가 늘어나지 않는다', () => {
  const third = { ...DEALS[0], amount: 33.3 };
  expect(sumOf([third, third, third])).toBe(99.9);
  expect(feeOf({ ...third, amount: 1200 })).toBe('1,200만 원');
});

test('들어온 돈은 입금일이 이번 달인 것만 센다', () => {
  expect(monthPay(DEALS, new Date(2026, 11, 22))).toBe(30);
  expect(monthPay(DEALS, new Date(2026, 11, 28))).toBe(30);
  expect(monthPay(DEALS, new Date(2026, 11, 3))).toBe(0);
  // 다음 해 같은 달은 세지 않는다
  expect(monthPay([{ ...DEALS[0], stage: '정산', payIn: 365 }], new Date(2026, 11, 3))).toBe(0);
});

test('단가를 비교하는 말을 쓰지 않는다', () => {
  expect(JSON.stringify(DEALS)).not.toMatch(/단가|시세|평균보다|(높|낮)은 금액/);
});
