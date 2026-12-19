import { toDisplayText } from '../text/wordJoiner';
import { CANVAS_HEIGHT, CANVAS_WIDTH, CAPTION_WIDTH } from '../video/composition';
import { clipIndexAtTime, type CaptionPosition, type CaptionStyle, type Project } from './project';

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

export type CaptionView = {
  clipId: string;
  text: string;
  style: CaptionStyle;
  position: CaptionPosition;
};

export function captionAt(project: Project, time: number): CaptionView | null {
  const clip = project.clips[clipIndexAtTime(project, time)];
  if (!clip || clip.caption.text.trim() === '') return null;
  return {
    clipId: clip.id,
    text: toDisplayText(clip.caption.text),
    style: clip.caption.style,
    position: clip.caption.position,
  };
}
