import { captionFrame } from '../caption';

describe('captionFrame', () => {
  test.each([
    ['bottom' as const, 1540],
    ['middle' as const, 890],
    ['top' as const, 240],
  ])('%s는 문단 y %p', (position, y) => {
    expect(captionFrame(position, 140)).toEqual({
      paragraph: { x: 60, y },
      box: { x: 36, y: y - 24, width: 1008, height: 188 },
    });
  });
});
