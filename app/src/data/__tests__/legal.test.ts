import { PRIVACY, TERMS } from '../legal';

const textOf = ({ parts }: typeof TERMS) => parts.flatMap(({ lines }) => lines).join('\n');

test('절마다 내용이 있고 번호가 이어진다', () => {
  for (const { parts } of [TERMS, PRIVACY]) {
    expect(parts.every(({ lines }) => lines.length > 0 && lines.every((line) => line.trim() !== ''))).toBe(true);
    expect(parts.map(({ title }) => Number(title.split('.')[0]))).toEqual(parts.map((_, i) => i + 1));
  }
});

test('인스타그램에서 받은 자료를 휴대폰에 두는 것과 지우는 방법을 알린다', () => {
  expect(textOf(PRIVACY)).toMatch(/댓글은 휴대폰에 받아 두고.*함께 지웁니다/);
});

test('AI가 쓴 글이라는 것과 글을 보내는 회사와 나라를 알린다', () => {
  expect(textOf(TERMS)).toContain('생성형 AI가 만듭니다');
  for (const word of ['Anthropic, PBC(미국)', 'Oracle Cloud(일본 오사카)', 'Hugging Face']) expect(textOf(PRIVACY)).toContain(word);
});

test('비서가 스스로 저장하는 것과 보내는 것과 지우는 방법을 알린다', () => {
  const text = textOf(PRIVACY);
  for (const word of ['스스로 저장', '고쳐 달라고 한 말', '비서가 정리한 글', '받은 제안의 글은 보내지 않습니다', '30일', '협찬을 지우면']) expect(text).toContain(word);
  expect(text).not.toContain('이용자가 누른 것만 저장');
});
