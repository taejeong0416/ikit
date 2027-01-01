import { REELS_COVER } from '../geometry';
import { TAGS } from '../tags';
import { layoutTitle, TITLES, titleOf } from '../titles';

const looksOf = (design: string, text: string) =>
  layoutTitle(design, text).lines.map(({ look }) => titleOf(design).looks.indexOf(look));

test('줄마다 정한 모양을 쓰고, 줄이 더 많으면 마지막 모양을 되풀이한다', () => {
  expect(looksOf('serif', '가\n나\n다\n라')).toEqual([0, 1, 2, 3]);
  expect(looksOf('serif', '가\n나\n다\n라\n마')).toEqual([0, 1, 2, 3, 3]);
  expect(looksOf('serif', '가')).toEqual([0]);
});

test('비운 줄은 자리를 차지하지 않고, 남은 줄은 자기 모양을 지킨다', () => {
  expect(looksOf('crayon', '\n겨울옷\n정리')).toEqual([1, 1]);
  const { lines, height } = layoutTitle('crayon', '\n겨울옷\n정리');
  expect(lines[0].y).toBeCloseTo(17.3 / 2);
  expect(height).toBeCloseTo(17.3 * 2);
  expect(layoutTitle('crayon', ' \n ')).toEqual({ lines: [], height: 0 });
});

test('목록은 비운 줄을 빼고 번호를 매긴다', () => {
  const texts = layoutTitle('memo', '제목\n둘째 줄\n하나\n\n둘').lines.map(({ text }) => text);
  expect(texts).toEqual(['제목', '둘째 줄', '1. 하나', '2. 둘']);
});

test('모든 제목과 이름표의 예시는 줄이 위에서 아래로 겹치지 않게 놓인다', () => {
  for (const { design, sample } of [...TITLES, ...TAGS]) {
    const { lines, height } = layoutTitle(design, sample);
    expect(lines).toHaveLength(sample.split('\n').length);
    lines.slice(1).forEach((line, i) => {
      const before = lines[i];
      expect(line.y - before.y).toBeGreaterThanOrEqual((line.look.height + before.look.height) / 2 - 1e-6);
    });
    expect(height).toBeGreaterThan(0);
  }
});

// 화면 폭을 100으로 보면 9:16 화면의 높이는 177.8이다
const HEIGHT = 1600 / 9;
const edgesOf = ({ design, sample, box, put }: (typeof TAGS)[number]) => {
  const half = layoutTitle(design, sample).height / 2 + (box?.edge ?? 0);
  const center = (put?.y ?? 0.3) * HEIGHT;
  return { top: center - half, bottom: center + half };
};

test('이름표가 처음 놓이는 자리는 릴스의 위아래에 가려지지 않는다', () => {
  for (const tag of TAGS) {
    expect(edgesOf(tag).top).toBeGreaterThanOrEqual(REELS_COVER.top * HEIGHT);
    expect(edgesOf(tag).bottom).toBeLessThanOrEqual((1 - REELS_COVER.bottom) * HEIGHT);
  }
});

test('제품 이름표는 광고 표시보다 아래에 놓여 이름이 길어도 겹치지 않는다', () => {
  const ad = Math.max(...TAGS.filter(({ group }) => group === '광고').map((tag) => edgesOf(tag).bottom));
  for (const tag of TAGS.filter(({ group }) => group === '제품')) expect(edgesOf(tag).top).toBeGreaterThan(ad);
});

test('모르는 이름은 첫 제목으로 그리고, 이름표는 자기 모양으로 그린다', () => {
  expect(titleOf('tagLime').label).toBe('형광 바탕');
  expect(titleOf('없는 이름')).toBe(TITLES[0]);
});
