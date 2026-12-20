import { EMPHASES, keepMarks, LABEL_STYLES, styleOf, toggleMark, wordsOf } from '../labels';

test('빈칸과 줄바꿈으로 단어를 나눈다', () => {
  expect(wordsOf(' 하루 10분이면\n충분해요 ')).toEqual(['하루', '10분이면', '충분해요']);
  expect(wordsOf('  ')).toEqual([]);
});

test('단어를 누르면 강조하고 다시 누르면 푼다', () => {
  expect(toggleMark([2], 0)).toEqual([0, 2]);
  expect(toggleMark([0, 2], 2)).toEqual([0]);
});

describe('문구를 고친 뒤의 강조', () => {
  test('앞에 단어를 넣어도 같은 단어를 따라간다', () => {
    expect(keepMarks('하루 10분이면 충분해요', '정말 하루 10분이면 충분해요', [1])).toEqual([2]);
  });

  test('고치거나 지운 단어의 강조는 사라진다', () => {
    expect(keepMarks('하루 10분이면 충분해요', '하루 20분이면 충분해요', [1, 2])).toEqual([2]);
    expect(keepMarks('하루 10분이면', '하루', [1])).toEqual([]);
  });

  test('같은 단어가 여럿이면 몇 번째인지 지킨다', () => {
    expect(keepMarks('진짜 좋아 진짜', '진짜 정말 좋아 진짜', [2])).toEqual([3]);
  });
});

test('스타일마다 함께 쓰는 강조 모양이 목록에 있다', () => {
  for (const { value, emphasis } of LABEL_STYLES) {
    expect(styleOf(value).value).toBe(value);
    expect(EMPHASES.some((one) => one.value === emphasis)).toBe(true);
  }
});
