import type { FrameDrawer } from '@azzapp/react-native-skia-video';
import {
  PaintStyle,
  Skia,
  StrokeJoin,
  TextAlign,
  type SkParagraph,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import { toDisplayText } from '../text/wordJoiner';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CAPTION_BOX_OPACITY,
  CAPTION_WIDTH,
  clipIndexAt,
  coverRect,
} from '../video/composition';
import { CAPTION_FONT_SIZE, CAPTION_STROKE_WIDTH, captionFrame } from './caption';
import { captionRanges, type CaptionPosition, type CaptionStyle, type Project } from './project';

export const CAPTION_FONT_FAMILY = 'PretendardSemiBold';
const BOX_RADIUS = 12;

type CaptionText = {
  start: number;
  end: number;
  fill: SkParagraph;
  stroke: SkParagraph | null;
  width: number;
  height: number;
  style: CaptionStyle;
  position: CaptionPosition;
};

function makeParagraph(
  text: string,
  color: string,
  fontSize: number,
  fontMgr: SkTypefaceFontProvider,
  strokePaint?: ReturnType<typeof Skia.Paint>,
) {
  const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, fontMgr);
  const textStyle = { color: Skia.Color(color), fontSize, fontFamilies: [CAPTION_FONT_FAMILY] };
  if (strokePaint) builder.pushStyle(textStyle, strokePaint);
  else builder.pushStyle(textStyle);
  const paragraph = builder.addText(text).pop().build();
  paragraph.layout(CAPTION_WIDTH);
  return paragraph;
}

export function buildReelTexts(project: Project, fontMgr: SkTypefaceFontProvider): CaptionText[] {
  const strokePaint = Skia.Paint();
  strokePaint.setColor(Skia.Color('black'));
  strokePaint.setStyle(PaintStyle.Stroke);
  strokePaint.setStrokeWidth(CAPTION_STROKE_WIDTH);
  strokePaint.setStrokeJoin(StrokeJoin.Round);

  return captionRanges(project).map(({ id, start, end }) => {
    const { text, style, position, size } = project.captions.find((c) => c.id === id)!;
    const display = toDisplayText(text);
    const color = style === 'invert' ? 'black' : 'white';
    const fontSize = CAPTION_FONT_SIZE[size];
    const fill = makeParagraph(display, color, fontSize, fontMgr);
    const stroke = style === 'outline' ? makeParagraph(display, 'black', fontSize, fontMgr, strokePaint) : null;
    return { start, end, fill, stroke, width: fill.getLongestLine(), height: fill.getHeight(), style, position };
  });
}

// 미리보기와 내보내기가 함께 쓴다. 1080x1920 좌표로 그리고 캔버스 크기에 맞춰 줄인다
export function createReelDrawer(captions: CaptionText[]): FrameDrawer {
  const imagePaint = Skia.Paint();
  const darkBox = Skia.Paint();
  darkBox.setColor(Skia.Color('black'));
  darkBox.setAlphaf(CAPTION_BOX_OPACITY);
  const lightBox = Skia.Paint();
  lightBox.setColor(Skia.Color('white'));

  return ({ canvas, videoComposition, currentTime, frames, width, height }) => {
    'worklet';
    canvas.save();
    canvas.scale(width / CANVAS_WIDTH, height / CANVAS_HEIGHT);

    const id = videoComposition.items[clipIndexAt(videoComposition, currentTime)].id;
    const frame = frames[id];
    if (frame) {
      canvas.drawImageRect(
        frame.image,
        coverRect(frame.width, frame.height, CANVAS_WIDTH, CANVAS_HEIGHT),
        { x: 0, y: 0, width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
        imagePaint,
      );
    }

    const caption = captions.find((c) => currentTime >= c.start && currentTime < c.end);
    if (caption) {
      const layout = captionFrame(caption.position, caption.height, caption.width);
      const box = { rect: layout.box, rx: BOX_RADIUS, ry: BOX_RADIUS };
      if (caption.style === 'box') canvas.drawRRect(box, darkBox);
      if (caption.style === 'invert') canvas.drawRRect(box, lightBox);
      if (caption.stroke) caption.stroke.paint(canvas, layout.paragraph.x, layout.paragraph.y);
      caption.fill.paint(canvas, layout.paragraph.x, layout.paragraph.y);
    }

    canvas.restore();
  };
}
