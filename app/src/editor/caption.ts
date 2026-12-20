import { CANVAS_HEIGHT, CANVAS_WIDTH, CAPTION_WIDTH } from '../video/composition';
import type { CaptionPosition, CaptionSize } from './project';

export const CAPTION_FONT_SIZE: Record<CaptionSize, number> = { small: 48, medium: 64, large: 84 };
export const CAPTION_STROKE_WIDTH = 10;
const CAPTION_MARGIN = 240;
const CAPTION_PADDING = 24;

// 문단은 늘 같은 폭에 가운데로 놓고, 상자만 글 길이에 맞춘다
export function captionFrame(position: CaptionPosition, paragraphHeight: number, textWidth: number) {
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
      x: (CANVAS_WIDTH - textWidth) / 2 - CAPTION_PADDING,
      y: y - CAPTION_PADDING,
      width: textWidth + 2 * CAPTION_PADDING,
      height: paragraphHeight + 2 * CAPTION_PADDING,
    },
  };
}
