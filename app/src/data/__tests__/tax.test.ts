import { afterTax, feeText, rateText, readFee, wonText } from '../tax';

test('2026년에 주는 돈은 3.3%, 2027년부터는 2.2%를 뗀다', () => {
  const [old, now] = [new Date(2026, 11, 31), new Date(2027, 0, 1)];
  expect([rateText(old), rateText(now)]).toEqual(['3.3%', '2.2%']);
  expect([afterTax(30, old), afterTax(120, now)]).toEqual([290100, 1173600]);
});

test('10원 아래는 떼지 않는다', () => {
  // 3%는 370원, 지방소득세는 37원이 아니라 30원
  expect(afterTax(1.2345, new Date(2026, 5, 1))).toBe(12345 - 370 - 30);
  expect(wonText(1173600)).toBe('1,173,600원');
});

test('금액은 쉼표와 억으로 나눠 적는다', () => {
  expect([0.5, 27.5, 50, 1200, 10000, 12000, 500000, 99.89999999999999].map(feeText)).toEqual([
    '0.5만 원', '27.5만 원', '50만 원', '1,200만 원', '1억 원', '1억 2,000만 원', '50억 원', '99.9만 원',
  ]);
});

test('적은 금액을 소수점까지 읽는다', () => {
  expect(['', '0', '27.', '27.5', '1,200', '50만', '.5', '만'].map(readFee)).toEqual([null, null, 27, 27.5, 1200, 50, 0.5, null]);
});
