const WORD_JOINER = '\u2060';
const ZWJ = 0x200d;

type Range = readonly [number, number];

const HANGUL_RANGES: Range[] = [
  [0xac00, 0xd7a3],
  [0x1100, 0x11ff],
  [0xa960, 0xa97f],
  [0xd7b0, 0xd7ff],
  [0x3130, 0x318f],
];

// 첫가끝 중성과 종성
const JAMO_TRAILING_RANGES: Range[] = [
  [0x1160, 0x11ff],
  [0xd7b0, 0xd7ff],
];

// 결합 문자(범주 M)
const COMBINING_MARK_RANGES: Range[] = [
  [0x0300, 0x036f],
  [0x0483, 0x0489],
  [0x0591, 0x05bd],
  [0x064b, 0x065f],
  [0x0900, 0x0903],
  [0x093a, 0x094f],
  [0x0e31, 0x0e31],
  [0x0e34, 0x0e3a],
  [0x0e47, 0x0e4e],
  [0x1ab0, 0x1aff],
  [0x1dc0, 0x1dff],
  [0x20d0, 0x20ff],
  [0x302a, 0x302f],
  [0x3099, 0x309a],
  [0xfe20, 0xfe2f],
];

const VARIATION_SELECTOR: Range = [0xfe00, 0xfe0f];
const SKIN_TONE: Range = [0x1f3fb, 0x1f3ff];
const REGIONAL_INDICATOR: Range = [0x1f1e6, 0x1f1ff];
const TAG: Range = [0xe0020, 0xe007f];

const inRange = (cp: number, [lo, hi]: Range) => cp >= lo && cp <= hi;
const inRanges = (cp: number, ranges: Range[]) => ranges.some((r) => inRange(cp, r));

const isWhitespace = (ch: string) => /\s/.test(ch);

const attachesToPrevious = (cp: number) =>
  cp === ZWJ ||
  inRange(cp, VARIATION_SELECTOR) ||
  inRange(cp, SKIN_TONE) ||
  inRange(cp, TAG) ||
  inRanges(cp, JAMO_TRAILING_RANGES) ||
  inRanges(cp, COMBINING_MARK_RANGES);

function joinWord(chars: string[]): string {
  if (!chars.some((ch) => inRanges(ch.codePointAt(0)!, HANGUL_RANGES))) {
    return chars.join('');
  }
  let out = '';
  let prev = -1;
  let regionalRun = 0;
  for (const ch of chars) {
    const cp = ch.codePointAt(0)!;
    const isRegional = inRange(cp, REGIONAL_INDICATOR);
    const secondFlagHalf = isRegional && regionalRun % 2 === 1;
    const skip =
      prev === -1 ||
      prev === ZWJ ||
      prev === 0x2060 ||
      ch === WORD_JOINER ||
      secondFlagHalf ||
      attachesToPrevious(cp);
    if (!skip) out += WORD_JOINER;
    out += ch;
    regionalRun = isRegional ? regionalRun + 1 : 0;
    prev = cp;
  }
  return out;
}

export function toDisplayText(text: string): string {
  let out = '';
  let word: string[] = [];
  for (const ch of text) {
    if (isWhitespace(ch)) {
      out += joinWord(word) + ch;
      word = [];
    } else {
      word.push(ch);
    }
  }
  return out + joinWord(word);
}

export function countWordJoiners(text: string): number {
  let count = 0;
  for (const ch of text) {
    if (ch === WORD_JOINER) count += 1;
  }
  return count;
}
