import { toDisplayText } from '../../text/wordJoiner';
import {
  AD_BOX_OPACITY,
  AD_FONT_SIZE,
  AD_PADDING,
  AD_POSITION,
  AD_TEXT,
  captionAt,
  captionFrame,
} from '../caption';
import { createSampleProject, setCaption } from '../project';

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

describe('captionAt', () => {
  const p = createSampleProject();

  test('그 시각 클립의 자막을 표시용 문구로 돌려준다', () => {
    expect(captionAt(p, 6)).toEqual({
      clipId: p.clips[1].id,
      text: toDisplayText('한 번만 발라도 하루 종일 촉촉해요'),
      style: 'box',
      position: 'bottom',
    });
  });

  test('빈 문구면 null이다', () => {
    const empty = setCaption(p, p.clips[1].id, { text: '  ' });
    expect(captionAt(empty, 6)).toBeNull();
    expect(captionAt(empty, 4)).not.toBeNull();
  });
});

test('광고 표시 상수', () => {
  expect(AD_TEXT).toBe('#광고');
  expect(AD_POSITION).toEqual({ x: 48, y: 48 });
  expect(AD_PADDING).toBe(12);
  expect(AD_FONT_SIZE).toBe(40);
  expect(AD_BOX_OPACITY).toBe(0.6);
});
