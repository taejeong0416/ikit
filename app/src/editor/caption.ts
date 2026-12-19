import { CANVAS_HEIGHT, CANVAS_WIDTH, CAPTION_WIDTH } from '../video/composition';
import type { CaptionPosition } from './project';

export const CAPTION_STROKE_WIDTH = 10;
const CAPTION_MARGIN = 240;
const CAPTION_PADDING = 24;

export const AD_TEXT = '#광고';
export const AD_POSITION = { x: 48, y: 48 };
export const AD_PADDING = 12;
export const AD_FONT_SIZE = 40;
export const AD_BOX_OPACITY = 0.6;

export function captionFrame(position: CaptionPosition, paragraphHeight: number) {
  'worklet';
  const x = (CANVAS_WIDTH - CAPTION_WIDTH) / 2;
  const y =
    position === 'top'
      ? CAPTION_MARGIN
      : position === 'middle'
        ? (CANVAS_HEIGHT - paragraphHeight) / 2
        : CANVAS_HEIGHT - CAPTION_MARGIN - paragraphHeight;
  return {
    paragraph: { x, y },
    box: {
      x: x - CAPTION_PADDING,
      y: y - CAPTION_PADDING,
      width: CAPTION_WIDTH + 2 * CAPTION_PADDING,
      height: paragraphHeight + 2 * CAPTION_PADDING,
    },
  };
}
