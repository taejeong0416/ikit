import { captionCenter, captionFrame } from '../caption';

const reel = { width: 1080, height: 1920 };

describe('captionFrame', () => {
  test.each([
    ['bottom' as const, 1540],
    ['middle' as const, 890],
    ['top' as const, 240],
    [0.25, 410],
  ])('%s는 문단 y %p', (position, y) => {
    expect(captionFrame(position, { width: 960, height: 140 }, reel)).toEqual({
      paragraph: { x: 60, y: expect.closeTo(y) },
      box: { x: 36, y: expect.closeTo(y - 24), width: 1008, height: 188 },
    });
  });

  test('짧은 글은 상자가 좁고 가운데에 있다', () => {
    const { paragraph, box } = captionFrame('bottom', { width: 300, height: 70 }, reel);
    expect(paragraph.x).toBe(60);
    expect(box).toMatchObject({ x: 366, width: 348 });
  });

  test('정사각 화면에서도 위아래로 화면 높이의 1/8을 비운다', () => {
    const square = { width: 1080, height: 1080 };
    expect(captionFrame('top', { width: 300, height: 100 }, square).paragraph.y).toBeCloseTo(135);
    expect(captionFrame('bottom', { width: 300, height: 100 }, square).paragraph.y).toBeCloseTo(845);
  });
});

test('끌어 옮긴 자막은 정한 높이에 남는다', () => {
  expect(captionCenter(0.4, 140, 1920)).toBe(0.4);
});
