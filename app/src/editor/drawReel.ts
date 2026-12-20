import type { FrameDrawer, VideoFrame } from '@azzapp/react-native-skia-video';
import {
  ClipOp,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TextAlign,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkImageFilter,
  type SkPaint,
  type SkParagraph,
  type SkPath,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import { toDisplayText } from '../text/wordJoiner';
import {
  CAPTION_FONT_SIZE,
  CAPTION_PADDING,
  CAPTION_STROKE_WIDTH,
  CAPTION_WIDTH,
  captionFrame,
} from './caption';
import { isPlain, lookMatrix } from './color';
import { anchorRange, motionAt, type BlurShape, type Content, type Overlay, type TextStyle } from './overlays';
import {
  captionRanges,
  clipRanges,
  RATIO_SIZE,
  type CaptionPosition,
  type CaptionStyle,
  type ClipMotion,
  type Frame,
  type Project,
} from './project';
import { stickerOf } from './stickers';
import { contrastOf, fontOf, type FontKey } from './textFonts';
import { blendAt, cutsOf, type Cut, type Side } from './transition';

// 크기를 바꾸지 않은 요소의 크기. 가로 1080 좌표를 쓴다
const TEXT_SIZE = 88;
const EMOJI_SIZE = 220;
const STICKER_SIZE = 280;
const PHOTO_WIDTH = 520;
const BLUR_SIZE: Record<BlurShape, { width: number; height: number }> = {
  circle: { width: 340, height: 340 },
  square: { width: 340, height: 340 },
  wide: { width: 560, height: 180 },
};
const BOX_RADIUS = 12;
const BOX_OPACITY = 0.6;
const MOSAIC_CELL = 34;
const BACKDROP_BLUR = 48;
// 움직임이 끝날 때까지 커지는 비율
const MOTION_ZOOM = 0.18;

// 파일 이름으로 찾는 사진
export type ReelImages = Record<string, SkImage | null>;
export type ReelAssets = { fontMgr: SkTypefaceFontProvider; images: ReelImages };

type Label = { fill: SkParagraph; stroke: SkParagraph | null; width: number; height: number };
type CaptionDraw = Label & { id: string; start: number; end: number; box: SkPaint | null; position: CaptionPosition };
type ClipDraw = {
  id: string;
  start: number;
  end: number;
  image: SkImage | null;
  frame: Frame;
  motion: ClipMotion;
  paint: SkPaint;
  backdrop: SkPaint | null;
};
export type OverlayDraw = {
  overlay: Overlay;
  start: number;
  end: number;
  width: number;
  height: number;
  label: Label | null;
  box: SkPaint | null;
  image: SkImage | null;
  path: SkPath | null;
  paint: SkPaint;
};
export type ReelScene = {
  width: number;
  height: number;
  clips: ClipDraw[];
  cuts: Cut[];
  captions: CaptionDraw[];
  overlays: OverlayDraw[];
};

function fillPaint(color: string, opacity = 1): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(opacity);
  return paint;
}

function strokePaint(color: string, width: number): SkPaint {
  const paint = fillPaint(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setStrokeCap(StrokeCap.Round);
  return paint;
}

type TextLook = { fontSize: number; color: string; font: FontKey | null; stroke?: number; shadow?: boolean };

// 끄는 동안 같은 글을 다시 배치하지 않는다
const MAX_PARAGRAPHS = 200;
const paragraphs = new WeakMap<SkTypefaceFontProvider, Map<string, SkParagraph>>();

function makeParagraph(text: string, look: TextLook, fontMgr: SkTypefaceFontProvider): SkParagraph {
  const made = paragraphs.get(fontMgr) ?? new Map<string, SkParagraph>();
  paragraphs.set(fontMgr, made);
  const key = JSON.stringify([text, look]);
  const before = made.get(key);
  if (before) return before;

  const font = look.font && fontOf(look.font);
  const style = {
    color: Skia.Color(look.color),
    fontSize: look.fontSize * (font?.grow ?? 1),
    fontFamilies: font ? [font.family] : [],
    shadows: look.shadow ? [{ color: Skia.Color('rgba(0, 0, 0, 0.7)'), offset: { x: 0, y: 3 }, blurRadius: 14 }] : [],
  };
  const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, fontMgr);
  if (look.stroke) builder.pushStyle(style, strokePaint(look.color, look.stroke));
  else builder.pushStyle(style);
  const paragraph = builder.addText(text).pop().build();
  paragraph.layout(CAPTION_WIDTH);
  if (made.size >= MAX_PARAGRAPHS) made.clear();
  made.set(key, paragraph);
  return paragraph;
}

type LabelStyle = CaptionStyle | TextStyle;

function makeLabel(
  text: string,
  style: LabelStyle,
  look: { fontSize: number; color: string; font: FontKey },
  fontMgr: SkTypefaceFontProvider,
): Label {
  const display = toDisplayText(text);
  const color = style === 'invert' ? contrastOf(look.color) : look.color;
  const fill = makeParagraph(display, { ...look, color, shadow: style === 'shadow' }, fontMgr);
  const stroke =
    style === 'outline'
      ? makeParagraph(display, { ...look, color: contrastOf(look.color), stroke: CAPTION_STROKE_WIDTH }, fontMgr)
      : null;
  return { fill, stroke, width: fill.getLongestLine(), height: fill.getHeight() };
}

const boxPaint = (style: LabelStyle, color: string) => {
  if (style === 'box') return fillPaint('#000000', BOX_OPACITY);
  return style === 'invert' ? fillPaint(color) : null;
};

function overlayParts(content: Content, { fontMgr, images }: ReelAssets) {
  const none = { label: null, box: null, image: null, path: null, paint: fillPaint('#000000') };
  switch (content.kind) {
    case 'text': {
      const label = makeLabel(content.text, content.style, { ...content, fontSize: TEXT_SIZE }, fontMgr);
      const size = { width: label.width + 2 * CAPTION_PADDING, height: label.height + 2 * CAPTION_PADDING };
      return { ...none, ...size, label, box: boxPaint(content.style, content.color) };
    }
    case 'emoji': {
      const look = { fontSize: EMOJI_SIZE, color: '#000000', font: null };
      const fill = makeParagraph(content.text, look, fontMgr);
      const size = { width: fill.getLongestLine(), height: fill.getHeight() };
      return { ...none, ...size, label: { fill, stroke: null, ...size } };
    }
    case 'sticker': {
      const { path, weight } = stickerOf(content.name);
      const paint = weight ? strokePaint(content.color, weight) : fillPaint(content.color);
      return { ...none, width: STICKER_SIZE, height: STICKER_SIZE, path: Skia.Path.MakeFromSVGString(path), paint };
    }
    case 'photo':
      return {
        ...none,
        width: PHOTO_WIDTH,
        height: PHOTO_WIDTH / content.aspect,
        image: images[content.file] ?? null,
      };
    case 'blur':
      return { ...none, ...BLUR_SIZE[content.shape] };
  }
}

export function buildReelScene(project: Project, assets: ReelAssets): ReelScene {
  const ranges = clipRanges(project);
  return {
    ...RATIO_SIZE[project.ratio],
    cuts: cutsOf(project),
    clips: project.clips.map((clip, i) => {
      const media = project.media.find((m) => m.id === clip.mediaId)!;
      const matrix = lookMatrix(clip.look);
      const paint = Skia.Paint();
      if (!isPlain(matrix)) paint.setColorFilter(Skia.ColorFilter.MakeMatrix(matrix));
      const backdrop = clip.frame.backdrop === 'blur' ? paint.copy() : null;
      backdrop?.setImageFilter(Skia.ImageFilter.MakeBlur(BACKDROP_BLUR, BACKDROP_BLUR, TileMode.Clamp, null));
      const image = media.kind === 'image' ? (assets.images[media.file] ?? null) : null;
      return { ...ranges[i], image, frame: clip.frame, motion: clip.motion, paint, backdrop };
    }),
    captions: captionRanges(project).map(({ id, start, end }) => {
      const { text, style, position, size, font, color } = project.captions.find((c) => c.id === id)!;
      const label = makeLabel(text, style, { fontSize: CAPTION_FONT_SIZE[size], font, color }, assets.fontMgr);
      return { ...label, id, start, end, box: boxPaint(style, color), position };
    }),
    overlays: project.overlays.map((overlay) => {
      const { start, end } = anchorRange(project, overlay);
      return { overlay, start, end, ...overlayParts(overlay.content, assets) };
    }),
  };
}

const MOSAIC = `
uniform shader source;
uniform float cell;
half4 main(float2 at) {
  return source.eval((floor(at / cell) + 0.5) * cell);
}`;

const mosaicEffect = Skia.RuntimeEffect.Make(MOSAIC)!;
// 미리보기와 내보내기가 같은 필터를 쓰면 내보낸 뒤 미리보기가 검게 나온다
function mosaicFilter() {
  const builder = Skia.RuntimeShaderBuilder(mosaicEffect);
  builder.setUniform('cell', [MOSAIC_CELL]);
  const soft = Skia.ImageFilter.MakeBlur(MOSAIC_CELL / 4, MOSAIC_CELL / 4, TileMode.Clamp, null);
  return Skia.ImageFilter.MakeRuntimeShader(builder, 'source', soft);
}

type Canvas = { canvas: SkCanvas; width: number; height: number };

function drawImageFrame(
  { canvas, width, height }: Canvas,
  source: { image: SkImage; width: number; height: number },
  fit: Frame['fit'],
  paint: SkPaint,
) {
  'worklet';
  const x = width / source.width;
  const y = height / source.height;
  const scale = fit === 'cover' ? Math.max(x, y) : Math.min(x, y);
  const w = source.width * scale;
  const h = source.height * scale;
  canvas.drawImageRect(
    source.image,
    { x: 0, y: 0, width: source.width, height: source.height },
    { x: -w / 2, y: -h / 2, width: w, height: h },
    paint,
  );
}

function drawClip(
  target: Canvas,
  clip: ClipDraw,
  frame: VideoFrame | undefined,
  time: number,
  side: Side,
  black: SkPaint,
  fade: SkPaint,
) {
  'worklet';
  const { canvas, width, height } = target;
  const source = clip.image
    ? { image: clip.image, width: clip.image.width(), height: clip.image.height() }
    : frame;
  const area = { x: -width / 2, y: -height / 2, width, height };
  canvas.save();
  if (side.alpha < 1) {
    fade.setAlphaf(side.alpha);
    canvas.saveLayer(fade);
  }
  canvas.translate(width / 2 + side.x * width, height / 2);
  canvas.scale(side.scale, side.scale);
  canvas.clipRect(area, ClipOp.Intersect, true);
  canvas.drawRect(area, black);
  if (source) {
    if (clip.backdrop) drawImageFrame(target, source, 'cover', clip.backdrop);
    const { x, y, rotation, flip, fit } = clip.frame;
    const past = Math.max(0, Math.min(1, (time - clip.start) / (clip.end - clip.start)));
    const moved = clip.motion === 'none' ? 0 : clip.motion === 'zoomIn' ? past : 1 - past;
    const scale = clip.frame.scale * (1 + moved * MOTION_ZOOM);
    canvas.translate(x * width, y * height);
    canvas.rotate(rotation, 0, 0);
    canvas.scale(flip ? -scale : scale, scale);
    drawImageFrame(target, source, fit, clip.paint);
  }
  if (side.alpha < 1) canvas.restore();
  canvas.restore();
}

function drawLabel(canvas: SkCanvas, { fill, stroke }: Label, x: number, y: number) {
  'worklet';
  stroke?.paint(canvas, x, y);
  fill.paint(canvas, x, y);
}

function drawOverlay(
  { canvas, width, height }: Canvas,
  item: OverlayDraw,
  time: number,
  mosaic: SkImageFilter,
  fade: SkPaint,
) {
  'worklet';
  const { overlay, label, box, image, path, paint } = item;
  const { content } = overlay;
  const motion = motionAt(overlay.motion, time - item.start, item.end - time);
  const area = { x: -item.width / 2, y: -item.height / 2, width: item.width, height: item.height };
  canvas.save();
  if (motion.alpha < 1) {
    fade.setAlphaf(motion.alpha);
    canvas.saveLayer(fade);
  }
  canvas.translate(overlay.x * width, (overlay.y + motion.dy) * height);
  canvas.rotate(overlay.rotation, 0, 0);
  canvas.scale(overlay.scale * motion.scale, overlay.scale * motion.scale);
  if (content.kind === 'blur') {
    const r = content.shape === 'circle' ? item.width / 2 : BOX_RADIUS;
    canvas.clipRRect({ rect: area, rx: r, ry: r }, ClipOp.Intersect, true);
    canvas.saveLayer(null, area, mosaic);
    canvas.restore();
  }
  if (box) canvas.drawRRect({ rect: area, rx: BOX_RADIUS, ry: BOX_RADIUS }, box);
  if (label) drawLabel(canvas, label, -CAPTION_WIDTH / 2, -label.height / 2);
  if (image) {
    canvas.drawImageRect(image, { x: 0, y: 0, width: image.width(), height: image.height() }, area, paint);
  }
  if (path) {
    canvas.translate(area.x, area.y);
    canvas.scale(item.width / 100, item.height / 100);
    canvas.drawPath(path, paint);
  }
  if (motion.alpha < 1) canvas.restore();
  canvas.restore();
}

const WHOLE: Side = { alpha: 1, x: 0, scale: 1 };

// 미리보기와 내보내기가 함께 쓴다. 가로 1080 좌표로 그리고 캔버스 크기에 맞춰 줄인다
export function createReelDrawer(scene: ReelScene): FrameDrawer {
  const black = fillPaint('#000000');
  const fade = Skia.Paint();
  const { clips, cuts, captions } = scene;
  // 모자이크는 장면만 가리고 글자와 스티커는 그 위에 남는다
  const isBlur = (item: OverlayDraw) => item.overlay.content.kind === 'blur';
  const overlays = [...scene.overlays.filter(isBlur), ...scene.overlays.filter((item) => !isBlur(item))];
  const mosaic = mosaicFilter();

  return ({ canvas, currentTime: time, frames, width, height }) => {
    'worklet';
    const target = { canvas, width: scene.width, height: scene.height };
    canvas.save();
    canvas.scale(width / scene.width, height / scene.height);

    const cut = cuts.findIndex((c) => Math.abs(time - c.at) < c.seconds / 2);
    if (cut >= 0) {
      const { at, seconds, kind } = cuts[cut];
      const { from, to } = blendAt(kind!, (time - at) / seconds + 0.5);
      canvas.drawRect({ x: 0, y: 0, width: scene.width, height: scene.height }, black);
      drawClip(target, clips[cut], frames[clips[cut].id], time, from, black, fade);
      drawClip(target, clips[cut + 1], frames[clips[cut + 1].id], time, to, black, fade);
    } else {
      let index = 0;
      for (let i = 0; i < clips.length; i++) if (time >= clips[i].start) index = i;
      const clip = clips[index];
      // 장면이 아직 준비되지 않았으면 검은 화면 대신 먼저 그린 그림을 남겨 둔다
      if (!clip.image && !frames[clip.id]) {
        canvas.restore();
        return;
      }
      drawClip(target, clip, frames[clip.id], time, WHOLE, black, fade);
    }

    for (const item of overlays) {
      if (time >= item.start && time < item.end) drawOverlay(target, item, time, mosaic, fade);
    }

    const caption = captions.find((c) => time >= c.start && time < c.end);
    if (caption) {
      const layout = captionFrame(caption.position, caption, scene);
      if (caption.box) canvas.drawRRect({ rect: layout.box, rx: BOX_RADIUS, ry: BOX_RADIUS }, caption.box);
      drawLabel(canvas, caption, layout.paragraph.x, layout.paragraph.y);
    }

    canvas.restore();
  };
}
