import {
  AD_BOX_OPACITY,
  AD_FONT_SIZE,
  AD_PADDING,
  AD_POSITION,
  AD_TEXT,
  captionFrame,
} from '../caption';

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

test('광고 표시 상수', () => {
  expect(AD_TEXT).toBe('#광고');
  expect(AD_POSITION).toEqual({ x: 48, y: 48 });
  expect(AD_PADDING).toBe(12);
  expect(AD_FONT_SIZE).toBe(40);
  expect(AD_BOX_OPACITY).toBe(0.6);
});
