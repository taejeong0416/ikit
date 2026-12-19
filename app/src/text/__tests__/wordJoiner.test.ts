import { countWordJoiners, toDisplayText } from '../wordJoiner';
import { SAMPLE_A, SAMPLE_B } from '../../samples';

const WJ = '\u2060';
const strip = (s: string) => s.split(WJ).join('');

describe('toDisplayText', () => {
  test('한글 어절은 글자 사이 네 곳에 U+2060이 들어간다', () => {
    expect(toDisplayText('안녕하세요')).toBe(['안', '녕', '하', '세', '요'].join(WJ));
  });

  test('한글이 섞인 어절은 모든 인접 글자 사이에 U+2060이 들어간다', () => {
    expect(toDisplayText('CapCut보다')).toBe([...'CapCut보다'].join(WJ));
    expect(toDisplayText('3개월간!')).toBe([...'3개월간!'].join(WJ));
  });

  test('한글이 섞인 문장 속 한글이 없는 어절은 그대로 남는다', () => {
    expect(toDisplayText('CapCut 3 !! 👍🏻 좋아')).toBe(`CapCut 3 !! 👍🏻 좋${WJ}아`);
  });

  test('한글이 없는 영어 문장은 원문과 같다', () => {
    const text = 'Hello world, this is CapCut!';
    expect(toDisplayText(text)).toBe(text);
  });

  test('빈 문자열과 공백류는 그대로 남고 그 앞뒤에 U+2060이 없다', () => {
    expect(toDisplayText('')).toBe('');
    expect(toDisplayText('가나  다\t라\n마\u00A0바')).toBe(`가${WJ}나  다\t라\n마\u00A0바`);
  });

  test('이모지의 대리 쌍, ZWJ 조합, 피부색 수식자, 국기 안에는 U+2060이 들어가지 않는다', () => {
    expect(toDisplayText('좋아요👍🏻')).toBe(`좋${WJ}아${WJ}요${WJ}👍🏻`);
    expect(toDisplayText('가👨‍👩‍👧')).toBe(`가${WJ}👨‍👩‍👧`);
    expect(toDisplayText('좋아요🇰🇷')).toBe(`좋${WJ}아${WJ}요${WJ}🇰🇷`);
    expect(toDisplayText('가🇰🇷🇯🇵')).toBe(`가${WJ}🇰🇷${WJ}🇯🇵`);
  });

  test('첫가끝 자모 음절 안에는 넣지 않고 호환 자모 사이에는 넣는다', () => {
    const han = '\u1112\u1161\u11AB';
    const guk = '\u1100\u116E\u11A8';
    expect(toDisplayText(han)).toBe(han);
    expect(toDisplayText(han + guk)).toBe(han + WJ + guk);
    expect(toDisplayText('ㅋㅋ')).toBe(`ㅋ${WJ}ㅋ`);
  });

  test('원문에 U+2060이 없으면 U+2060을 지운 결과가 원문과 같다', () => {
    for (const text of [SAMPLE_A, SAMPLE_B, 'CapCut 3 !! 👍🏻 좋아', '가나  다\t라\n마\u00A0바']) {
      expect(strip(toDisplayText(text))).toBe(text);
    }
  });

  test('원문의 U+2060은 남고 바로 앞뒤에 겹쳐 들어가지 않는다', () => {
    const out = toDisplayText(`가${WJ}나다`);
    expect(out).toBe(`가${WJ}나${WJ}다`);
    expect(out.includes(WJ + WJ)).toBe(false);
  });

  test('결합 문자, 이체 선택자, 태그 문자 앞에는 넣지 않는다', () => {
    expect(toDisplayText('가\u0301나')).toBe(`가\u0301${WJ}나`);
    expect(toDisplayText('좋아❤\uFE0F')).toBe(`좋${WJ}아${WJ}❤\uFE0F`);
    const england = '🏴\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}';
    expect(toDisplayText(`가${england}`)).toBe(`가${WJ}${england}`);
  });

  test('범주 M에 드는 문자마다 앞에 넣지 않고, 들지 않는 U+093D 앞에는 넣는다', () => {
    const marks = ['\u0670', '\u06D6', '\u0951', '\u0981', '\uFE00', '\u{E0100}', '\u{1D165}'];
    for (const mark of marks) {
      expect(toDisplayText(`가${mark}나`)).toBe(`가${mark}${WJ}나`);
    }
    expect(toDisplayText('가\u093D')).toBe(`가${WJ}\u093D`);
  });

  test('시험 문장 A의 표시용 문자열에는 U+2060이 35개 있다', () => {
    expect(countWordJoiners(SAMPLE_A)).toBe(0);
    expect(countWordJoiners(toDisplayText(SAMPLE_A))).toBe(35);
  });
});
