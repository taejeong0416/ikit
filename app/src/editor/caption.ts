import type { CaptionPosition, CaptionSize } from './project';

export const CAPTION_WIDTH = 960;
export const CAPTION_FONT_SIZE: Record<CaptionSize, number> = { small: 48, medium: 64, large: 84 };
export const CAPTION_STROKE_WIDTH = 10;
export const CAPTION_PADDING = 24;

// 자막 가운데의 높이(0-1). 위와 아래에는 화면 높이의 1/8을 비운다
export function captionCenter(position: CaptionPosition, paragraphHeight: number, canvasHeight: number) {
  'worklet';
  const half = paragraphHeight / 2 / canvasHeight;
  if (position === 'top') return 1 / 8 + half;
  if (position === 'middle') return 1 / 2;
  if (position === 'bottom') return 7 / 8 - half;
  return position;
}

type Size = { width: number; height: number };

// 문단은 늘 같은 폭에 가운데로 놓고, 상자만 글 길이에 맞춘다
export function captionFrame(position: CaptionPosition, text: Size, canvas: Size) {
  'worklet';
  const y = captionCenter(position, text.height, canvas.height) * canvas.height - text.height / 2;
  return {
    paragraph: { x: (canvas.width - CAPTION_WIDTH) / 2, y },
    box: {
      x: (canvas.width - text.width) / 2 - CAPTION_PADDING,
      y: y - CAPTION_PADDING,
      width: text.width + 2 * CAPTION_PADDING,
      height: text.height + 2 * CAPTION_PADDING,
    },
  };
}
