import { afterTax, rateText, wonText } from '../tax';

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
