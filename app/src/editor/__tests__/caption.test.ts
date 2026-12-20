import { captionFrame } from '../caption';

describe('captionFrame', () => {
  test.each([
    ['bottom' as const, 1540],
    ['middle' as const, 890],
    ['top' as const, 240],
  ])('%s는 문단 y %p', (position, y) => {
    expect(captionFrame(position, 140, 960)).toEqual({
      paragraph: { x: 60, y },
      box: { x: 36, y: y - 24, width: 1008, height: 188 },
    });
  });

  test('짧은 글은 상자가 좁고 가운데에 있다', () => {
    const { paragraph, box } = captionFrame('bottom', 70, 300);
    expect(paragraph.x).toBe(60);
    expect(box).toMatchObject({ x: 366, width: 348 });
  });
});
