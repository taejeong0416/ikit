export type LabelStyle =
  | 'shadow'
  | 'box'
  | 'outline'
  | 'invert'
  | 'paper'
  | 'torn'
  | 'sticker'
  | 'tape'
  | 'bubble'
  | 'pop'
  | 'thin'
  | 'glow'
  | 'crayon'
  | 'block'
  | 'pen';
export type Emphasis = 'color' | 'big' | 'marker' | 'underline' | 'cutout' | 'ring' | 'dots';

// emphasis는 스타일을 고를 때 함께 정하는 강조 모양
export const LABEL_STYLES: { value: LabelStyle; label: string; emphasis: Emphasis }[] = [
  { value: 'shadow', label: '글자만', emphasis: 'color' },
  { value: 'box', label: '상자', emphasis: 'color' },
  { value: 'outline', label: '외곽선', emphasis: 'color' },
  { value: 'invert', label: '색 바탕', emphasis: 'marker' },
  { value: 'paper', label: '종이 조각', emphasis: 'cutout' },
  { value: 'torn', label: '찢은 종이', emphasis: 'marker' },
  { value: 'sticker', label: '스티커', emphasis: 'color' },
  { value: 'tape', label: '테이프', emphasis: 'marker' },
  { value: 'bubble', label: '말풍선', emphasis: 'marker' },
  { value: 'pop', label: '입체', emphasis: 'big' },
  { value: 'thin', label: '가는 선', emphasis: 'color' },
  { value: 'glow', label: '빛', emphasis: 'color' },
  { value: 'crayon', label: '크레용', emphasis: 'color' },
  { value: 'block', label: '각진 바탕', emphasis: 'marker' },
  { value: 'pen', label: '펜 말풍선', emphasis: 'marker' },
];
export const styleOf = (value: LabelStyle) => LABEL_STYLES.find((style) => style.value === value)!;

export const EMPHASES: { value: Emphasis; label: string }[] = [
  { value: 'color', label: '색 글자' },
  { value: 'big', label: '큰 글자' },
  { value: 'marker', label: '형광펜' },
  { value: 'underline', label: '손 밑줄' },
  { value: 'cutout', label: '색종이' },
  { value: 'ring', label: '동그라미' },
  { value: 'dots', label: '방점' },
];

export const wordsOf = (text: string) => text.split(/\s+/).filter((word) => word !== '');

export const toggleMark = (marks: number[], index: number) =>
  marks.includes(index) ? marks.filter((mark) => mark !== index) : [...marks, index].sort((a, b) => a - b);

// 문구를 고쳐도 남은 단어의 강조를 지킨다. 같은 단어가 여럿이면 몇 번째인지로 찾는다
export function keepMarks(before: string, after: string, marks: number[]): number[] {
  const from = wordsOf(before);
  const to = wordsOf(after);
  return marks
    .map((mark) => {
      const nth = from.slice(0, mark).filter((word) => word === from[mark]).length;
      return to.flatMap((word, i) => (word === from[mark] ? [i] : []))[nth] ?? -1;
    })
    .filter((mark) => mark >= 0)
    .sort((a, b) => a - b);
}
