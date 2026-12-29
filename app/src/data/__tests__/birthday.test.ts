import { birthdayOf, birthdayText, canJoin } from '../birthday';

const TODAY = '2026-12-29';

test('숫자 여덟 자리만 생년월일로 받는다', () => {
  expect(birthdayOf('19980304', TODAY)).toBe('1998-03-04');
  expect(birthdayOf('1998. 03. 04', TODAY)).toBe('1998-03-04');
  for (const text of ['', '1998', '1998030', '199803041']) expect(birthdayOf(text, TODAY)).toBeNull();
});

test('없는 날짜와 미래의 날짜는 받지 않는다', () => {
  for (const text of ['19980230', '19981301', '20250229', '18991231', '20261230']) expect(birthdayOf(text, TODAY)).toBeNull();
  expect(birthdayOf('20240229', TODAY)).toBe('2024-02-29');
  expect(birthdayOf('20261229', TODAY)).toBe('2026-12-29');
});

test('만 14세가 되는 날부터 가입할 수 있다', () => {
  expect(canJoin('2012-12-29', TODAY)).toBe(true);
  expect(canJoin('2012-12-30', TODAY)).toBe(false);
});

test('적는 동안 연, 월, 일을 나눠 보여 준다', () => {
  expect(['1998', '199803', '19980304', '1998. 03. 0'].map(birthdayText)).toEqual(['1998', '1998. 03', '1998. 03. 04', '1998. 03. 0']);
});
