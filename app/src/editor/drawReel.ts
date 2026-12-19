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
  CAPTION_FONT_SIZE,
  CAPTION_WIDTH,
  clipIndexAt,
  coverRect,
} from '../video/composition';
import {
  AD_BOX_OPACITY,
  AD_FONT_SIZE,
  AD_PADDING,
  AD_POSITION,
  AD_TEXT,
  CAPTION_STROKE_WIDTH,
  captionFrame,
} from './caption';
import { captionRanges, type CaptionPosition, type CaptionStyle, type Project } from './project';

export const CAPTION_FONT_FAMILY = 'PretendardSemiBold';

type CaptionText = {
  start: number;
  end: number;
  fill: SkParagraph;
  stroke: SkParagraph | null;
  height: number;
  style: CaptionStyle;
  position: CaptionPosition;
};

export type ReelTexts = {
  captions: CaptionText[];
  ad: { paragraph: SkParagraph; width: number; height: number } | null;
};

function makeParagraph(
  text: string,
  fontSize: number,
  color: string,
  width: number,
  fontMgr: SkTypefaceFontProvider,
  textAlign: TextAlign,
  strokePaint?: ReturnType<typeof Skia.Paint>,
) {
  const builder = Skia.ParagraphBuilder.Make({ textAlign }, fontMgr);
  const textStyle = { color: Skia.Color(color), fontSize, fontFamilies: [CAPTION_FONT_FAMILY] };
  if (strokePaint) builder.pushStyle(textStyle, strokePaint);
  else builder.pushStyle(textStyle);
  const paragraph = builder.addText(text).pop().build();
  paragraph.layout(width);
  return paragraph;
}

export function buildReelTexts(project: Project, fontMgr: SkTypefaceFontProvider): ReelTexts {
  const strokePaint = Skia.Paint();
  strokePaint.setColor(Skia.Color('black'));
  strokePaint.setStyle(PaintStyle.Stroke);
  strokePaint.setStrokeWidth(CAPTION_STROKE_WIDTH);
  strokePaint.setStrokeJoin(StrokeJoin.Round);

  const captions = captionRanges(project).map(({ id, start, end }): CaptionText => {
    const { text, style, position } = project.captions.find((c) => c.id === id)!;
    const display = toDisplayText(text);
    const color = style === 'invert' ? 'black' : 'white';
    const fill = makeParagraph(display, CAPTION_FONT_SIZE, color, CAPTION_WIDTH, fontMgr, TextAlign.Center);
    const stroke =
      style === 'outline'
        ? makeParagraph(display, CAPTION_FONT_SIZE, 'black', CAPTION_WIDTH, fontMgr, TextAlign.Center, strokePaint)
        : null;
    return { start, end, fill, stroke, height: fill.getHeight(), style, position };
  });

  if (project.brand === null) return { captions, ad: null };
  const ad = makeParagraph(AD_TEXT, AD_FONT_SIZE, 'white', CANVAS_WIDTH, fontMgr, TextAlign.Left);
  return {
    captions,
    ad: { paragraph: ad, width: Math.ceil(ad.getLongestLine()), height: ad.getHeight() },
  };
}

// 미리보기와 내보내기가 함께 쓴다. 1080x1920 좌표로 그리고 캔버스 크기에 맞춰 줄인다
export function createReelDrawer(texts: ReelTexts): FrameDrawer {
  const imagePaint = Skia.Paint();
  const darkBox = Skia.Paint();
  darkBox.setColor(Skia.Color('black'));
  darkBox.setAlphaf(CAPTION_BOX_OPACITY);
  const lightBox = Skia.Paint();
  lightBox.setColor(Skia.Color('white'));
  const adBox = Skia.Paint();
  adBox.setColor(Skia.Color('black'));
  adBox.setAlphaf(AD_BOX_OPACITY);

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

    const caption = texts.captions.find((c) => currentTime >= c.start && currentTime < c.end);
    if (caption) {
      const layout = captionFrame(caption.position, caption.height);
      if (caption.style === 'box') canvas.drawRect(layout.box, darkBox);
      if (caption.style === 'invert') canvas.drawRect(layout.box, lightBox);
      if (caption.stroke) caption.stroke.paint(canvas, layout.paragraph.x, layout.paragraph.y);
      caption.fill.paint(canvas, layout.paragraph.x, layout.paragraph.y);
    }

    const ad = texts.ad;
    if (ad) {
      canvas.drawRect(
        {
          x: AD_POSITION.x,
          y: AD_POSITION.y,
          width: ad.width + 2 * AD_PADDING,
          height: ad.height + 2 * AD_PADDING,
        },
        adBox,
      );
      ad.paragraph.paint(canvas, AD_POSITION.x + AD_PADDING, AD_POSITION.y + AD_PADDING);
    }

    canvas.restore();
  };
}
