import type { FrameDrawer, VideoFrame } from '@azzapp/react-native-skia-video';
import {
  ClipOp,
  FilterMode,
  MipmapMode,
  Skia,
  TileMode,
  type SkCanvas,
  type SkImage,
  type SkImageFilter,
  type SkPaint,
  type SkPath,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import { artOf } from './artStickers';
import { CAPTION_FONT_SIZE, CAPTION_PADDING, CAPTION_WIDTH, captionFrame } from './caption';
import { isPlain, lookMatrix } from './color';
import { drawLabel, fillPaint, makeLabel, makeParagraph, strokePaint, type Label } from './drawLabel';
import { drawTitle, makeTitle, type Title } from './drawTitle';
import { poseAt } from './loops';
import { anchorRange, motionAt, type BlurShape, type Content, type Overlay } from './overlays';
import {
  captionRanges,
  clipRanges,
  RATIO_SIZE,
  type CaptionPosition,
  type ClipMotion,
  type Frame,
  type Project,
} from './project';
import { stickerOf } from './stickers';
import { blendAt, cutsOf, type Cut, type Side } from './transition';

// 크기를 바꾸지 않은 요소의 크기. 가로 1080 좌표를 쓴다
const TEXT_SIZE = 88;
const EMOJI_SIZE = 220;
const STICKER_SIZE = 280;
const PHOTO_WIDTH = 520;
const ART_HEIGHT = { 입체: 320, 물건: 520 };
// 옆으로 도는 요소를 보는 거리. 요소의 폭을 1로 본다
const TURN_DISTANCE = 3.6;
const BLUR_SIZE: Record<BlurShape, { width: number; height: number }> = {
  circle: { width: 340, height: 340 },
  square: { width: 340, height: 340 },
  wide: { width: 560, height: 180 },
};
const BLUR_RADIUS = 12;
const MOSAIC_CELL = 34;
const BACKDROP_BLUR = 48;
// 움직임이 끝날 때까지 커지는 비율
const MOTION_ZOOM = 0.18;

// 파일 이름으로 찾는 사진과 artKey로 찾는 스티커
export type ReelImages = Record<string, SkImage | null>;
export const artKey = (name: string) => `art:${name}`;
export type ReelAssets = { fontMgr: SkTypefaceFontProvider; images: ReelImages };

type CaptionDraw = Label & { id: string; start: number; end: number; position: CaptionPosition };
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
  title: Title | null;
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

function overlayParts(content: Content, { fontMgr, images }: ReelAssets) {
  const none = { label: null, title: null, image: null, path: null, paint: fillPaint('#000000') };
  switch (content.kind) {
    case 'text': {
      const label = makeLabel(content.text, { ...content, fontSize: TEXT_SIZE }, fontMgr);
      const size = { width: label.width + 2 * CAPTION_PADDING, height: label.height + 2 * CAPTION_PADDING };
      return { ...none, ...size, label };
    }
    case 'title': {
      const title = makeTitle(content.design, content.text, fontMgr);
      return { ...none, width: title.width, height: title.height, title };
    }
    case 'art': {
      const { group, aspect } = artOf(content.name);
      const height = ART_HEIGHT[group];
      return { ...none, width: height * aspect, height, image: images[artKey(content.name)] ?? null };
    }
    case 'emoji': {
      const look = { fontSize: EMOJI_SIZE, color: '#000000', font: null };
      const fill = makeParagraph(content.text, look, fontMgr);
      const size = { width: fill.getLongestLine(), height: fill.getHeight() };
      return { ...none, ...size, label: { under: [], layers: [{ paragraph: fill, dx: 0, dy: 0 }], over: [], ...size } };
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
      const caption = project.captions.find((c) => c.id === id)!;
      const label = makeLabel(caption.text, { ...caption, fontSize: CAPTION_FONT_SIZE[caption.size] }, assets.fontMgr);
      return { ...label, id, start, end, position: caption.position };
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

function drawOverlay(
  { canvas, width, height }: Canvas,
  item: OverlayDraw,
  time: number,
  mosaic: SkImageFilter,
  fade: SkPaint,
) {
  'worklet';
  const { overlay, label, title, image, path, paint } = item;
  const { content } = overlay;
  const motion = motionAt(overlay.motion, time - item.start, item.end - time);
  const pose = poseAt(overlay.loop, time - item.start);
  const area = { x: -item.width / 2, y: -item.height / 2, width: item.width, height: item.height };
  canvas.save();
  if (motion.alpha < 1) {
    fade.setAlphaf(motion.alpha);
    canvas.saveLayer(fade);
  }
  canvas.translate(overlay.x * width, (overlay.y + motion.dy) * height);
  canvas.rotate(overlay.rotation, 0, 0);
  canvas.scale(overlay.scale * motion.scale, overlay.scale * motion.scale);
  canvas.translate(pose.dx * item.width, pose.dy * item.height);
  canvas.rotate(pose.rotation, 0, 0);
  canvas.scale(pose.sx, pose.sy);
  if (pose.turn !== 0) {
    const turn = (pose.turn * Math.PI) / 180;
    const depth = Math.sin(turn) / (TURN_DISTANCE * item.width);
    canvas.concat([Math.cos(turn), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, depth, 0, 0, 1]);
  }
  if (content.kind === 'blur') {
    const r = content.shape === 'circle' ? item.width / 2 : BLUR_RADIUS;
    canvas.clipRRect({ rect: area, rx: r, ry: r }, ClipOp.Intersect, true);
    canvas.saveLayer(null, area, mosaic);
    canvas.restore();
  }
  if (label) drawLabel(canvas, label, -CAPTION_WIDTH / 2, -label.height / 2);
  if (title) drawTitle(canvas, title);
  if (image) {
    const whole = { x: 0, y: 0, width: image.width(), height: image.height() };
    canvas.drawImageRectOptions(image, whole, area, FilterMode.Linear, MipmapMode.Linear, paint);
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
      drawLabel(canvas, caption, layout.paragraph.x, layout.paragraph.y);
    }

    canvas.restore();
  };
}
