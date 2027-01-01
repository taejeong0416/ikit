import {
  BlurStyle,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TextAlign,
  type SkCanvas,
  type SkPaint,
  type SkParagraph,
  type SkPath,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import { toDisplayText } from '../text/wordJoiner';
import { CAPTION_PADDING, CAPTION_WIDTH } from './caption';
import type { Emphasis, LabelStyle } from './labels';
import {
  bubble,
  cutPaper,
  handLine,
  handRing,
  markerBand,
  penCloud,
  seedOf,
  tape,
  tornPaper,
  type Area,
} from './shapes';
import { contrastOf, familiesOf, fontOf, type FontKey } from './textFonts';

export type LabelLook = {
  style: LabelStyle;
  fontSize: number;
  color: string;
  font: FontKey;
  // 강조한 단어의 차례
  marks?: number[];
  emphasis?: Emphasis;
  accent?: string;
};

export type Shape = { path: SkPath; paint: SkPaint; dx: number; dy: number };
export type Layer = { paragraph: SkParagraph; dx: number; dy: number };
// 왼쪽 위를 문단의 자리에 맞추고 under, layers, over 순서로 그린다
export type Label = { under: Shape[]; layers: Layer[]; over: Shape[]; width: number; height: number };

const INK = '#111111';
const PAPER = '#FFFFFF';
const BOX_RADIUS = 12;
const BOX_OPACITY = 0.6;
// 줄마다 바탕을 까는 스타일의 줄 높이
const LINED = 1.42;
const LINED_STYLES: LabelStyle[] = ['invert', 'paper', 'torn', 'tape', 'block'];
const BIG = 1.3;
// 단어 둘레에 덧그리는 강조가 윗줄과 아랫줄에 닿지 않는 줄 높이
const ROOMY = 1.36;
const ROOMY_EMPHASES: Emphasis[] = ['underline', 'cutout', 'ring', 'dots'];

export function fillPaint(color: string, opacity = 1): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  paint.setAlphaf(opacity);
  return paint;
}

export function strokePaint(color: string, width: number): SkPaint {
  const paint = fillPaint(color);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setStrokeCap(StrokeCap.Round);
  return paint;
}

function shadowPaint(opacity: number, blur: number): SkPaint {
  const paint = fillPaint('#000000', opacity);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true));
  return paint;
}

const CRAYON = `
uniform float size;
uniform float3 color;
float hash(float2 p) {
  return fract(sin(dot(p, float2(12.99, 78.23))) * 43758.5);
}
float cloud(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + 1.0), f.x), f.y);
}
half4 main(float2 at) {
  float2 p = at / size;
  float grain = cloud(p * float2(30, 40)) * 0.65 + cloud(p * float2(66, 84)) * 0.35;
  float alpha = 1.0 - 0.9 * smoothstep(0.66, 0.8, grain);
  return half4(half3(color * alpha), half(alpha));
}`;
const crayonEffect = Skia.RuntimeEffect.Make(CRAYON)!;

// 글자 결이 글자를 따라 움직이게 글자의 좌표로 그린다
export function crayonPaint(color: string, fontSize: number, width = 0): SkPaint {
  const paint = width > 0 ? strokePaint(color, width) : fillPaint(color);
  const [r, g, b] = Skia.Color(color);
  paint.setShader(crayonEffect.makeShader([fontSize, r, g, b]));
  // 가장자리를 거칠게 한다
  if (width > 0) paint.setPathEffect(Skia.PathEffect.MakeDiscrete(fontSize * 0.07, fontSize * 0.022, 3));
  return paint;
}

export function blurStroke(color: string, width: number, blur: number): SkPaint {
  const paint = strokePaint(color, width);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true));
  return paint;
}

type TextLook = { fontSize: number; color: string; font: FontKey | null; lineHeight?: number };
// 강조한 단어에 따로 입히는 모양. gap은 앞뒤 빈칸을 넓히는 거리
type MarkLook = { marks: number[]; color: string; scale: number; gap: number };
// plain과 plainMark는 테두리와 그림자 없이 자리만 차지하게 둔다
type Ink = { stroke?: number; blur?: number; crayon?: boolean; shadow?: boolean; plain?: boolean; plainMark?: boolean };

// 끄는 동안 같은 글을 다시 배치하지 않는다
const MAX_PARAGRAPHS = 200;
const paragraphs = new WeakMap<SkTypefaceFontProvider, Map<string, SkParagraph>>();

export function makeParagraph(
  text: string,
  look: TextLook,
  fontMgr: SkTypefaceFontProvider,
  mark: MarkLook | null = null,
  ink: Ink = {},
): SkParagraph {
  const made = paragraphs.get(fontMgr) ?? new Map<string, SkParagraph>();
  paragraphs.set(fontMgr, made);
  const key = JSON.stringify([text, look, mark, ink]);
  const before = made.get(key);
  if (before) return before;

  const font = look.font && fontOf(look.font);
  const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center }, fontMgr);
  const add = (part: string, color: string, scale: number, plain = false, gap = 0) => {
    const hidden = plain && ink.stroke !== undefined;
    const style = {
      color: Skia.Color(hidden ? 'transparent' : color),
      letterSpacing: gap,
      fontSize: look.fontSize * (font?.grow ?? 1) * scale,
      fontFamilies: look.font ? familiesOf(look.font) : [],
      shadows:
        ink.shadow && !plain
          ? [{ color: Skia.Color('rgba(0, 0, 0, 0.7)'), offset: { x: 0, y: 3 }, blurRadius: 14 }]
          : [],
      ...(look.lineHeight && { heightMultiplier: look.lineHeight, halfLeading: true }),
    };
    if (ink.crayon && !hidden) builder.pushStyle(style, crayonPaint(color, look.fontSize, ink.stroke));
    else if (ink.blur && ink.stroke && !hidden) builder.pushStyle(style, blurStroke(color, ink.stroke, ink.blur));
    else if (ink.stroke && !hidden) builder.pushStyle(style, strokePaint(color, ink.stroke));
    else builder.pushStyle(style);
    builder.addText(part).pop();
  };
  const parts = partsOf(text);
  const marked = (i: number) => {
    const word = parts[i]?.word ?? null;
    return mark !== null && word !== null && mark.marks.includes(word);
  };
  parts.forEach(({ part, word }, i) => {
    if (mark && marked(i)) add(part, mark.color, mark.scale, ink.plainMark);
    else add(part, look.color, 1, ink.plain, mark && word === null && (marked(i - 1) || marked(i + 1)) ? mark.gap : 0);
  });
  const paragraph = builder.build();
  paragraph.layout(CAPTION_WIDTH);
  if (made.size >= MAX_PARAGRAPHS) made.clear();
  made.set(key, paragraph);
  return paragraph;
}

// 단어와 빈칸을 차례로 나눈다. word는 몇 번째 단어인지, start는 글 안의 자리
function partsOf(text: string) {
  let start = 0;
  let count = 0;
  return text
    .split(/(\s+)/)
    .filter((part) => part !== '')
    .map((part) => {
      const word = /^\s/.test(part) ? null : count++;
      const found = { part, word, start, end: start + part.length };
      start = found.end;
      return found;
    });
}

const grow = ({ x, y, width, height }: Area, h: number, v: number): Area => ({
  x: x - h,
  y: y - v,
  width: width + 2 * h,
  height: height + 2 * v,
});

export const pathOf = (svg: string) => Skia.Path.MakeFromSVGString(svg)!;
const roundPath = ({ x, y, width, height }: Area, r: number) =>
  Skia.Path.RRect({ rect: { x, y, width, height }, rx: r, ry: r });

export const shape = (path: SkPath, paint: SkPaint, dx = 0, dy = 0): Shape => ({ path, paint, dx, dy });
const withShadow = (path: SkPath, paint: SkPaint, size: number) => [
  shape(path, shadowPaint(0.34, size * 0.1), 0, size * 0.07),
  shape(path, paint),
];

// 줄마다 글 길이에 맞춘 바탕의 자리. 줄 사이를 조금 띄운다
function linesOf(paragraph: SkParagraph, size: number, gap: number): Area[] {
  return paragraph
    .getLineMetrics()
    .filter(({ width }) => width > 0)
    .map(({ left, width, baseline, ascent, descent }) => ({
      x: left - size * 0.34,
      y: baseline - ascent + gap / 2,
      width: width + size * 0.68,
      height: ascent + descent - gap,
    }));
}

function backdrop({ style, color, fontSize }: LabelLook, paragraph: SkParagraph, seed: number): Shape[] {
  const whole = { x: 0, y: 0, width: paragraph.getLongestLine(), height: paragraph.getHeight() };
  const block = grow({ ...whole, x: (CAPTION_WIDTH - whole.width) / 2 }, CAPTION_PADDING, CAPTION_PADDING);
  const perLine = (gap: number, draw: (line: Area, seed: number) => Shape[]) =>
    linesOf(paragraph, fontSize, gap).flatMap((line, i) => draw(line, seed + i * 97));
  switch (style) {
    case 'box':
      return [shape(roundPath(block, BOX_RADIUS), fillPaint(contrastOf(color), BOX_OPACITY))];
    case 'bubble':
      return withShadow(pathOf(bubble(block)), fillPaint(color), fontSize);
    case 'pen':
      return [
        shape(pathOf(penCloud(grow(block, fontSize * 0.3, 0), seed)), fillPaint(color)),
        ...(contrastOf(color) === INK
          ? [shape(pathOf(penCloud(grow(block, fontSize * 0.3, 0), seed)), strokePaint(INK, fontSize * 0.05))]
          : []),
      ];
    case 'block':
      return perLine(fontSize * 0.04, ({ x, y, width, height }) => [
        shape(Skia.Path.Rect({ x, y, width, height }), fillPaint(color)),
      ]);
    case 'invert':
      // 줄끼리 이어 붙인다
      return perLine(-2, (line) => [shape(roundPath(line, fontSize * 0.22), fillPaint(color))]);
    case 'paper':
      return perLine(fontSize * 0.1, (line, s) => withShadow(pathOf(cutPaper(line, s)), fillPaint(color), fontSize));
    case 'torn':
      return perLine(fontSize * 0.06, (line, s) => [
        // 찢긴 가장자리에 종이의 흰 속이 보인다
        ...withShadow(pathOf(tornPaper(grow(line, fontSize * 0.06, fontSize * 0.04), s)), fillPaint(PAPER), fontSize),
        shape(pathOf(tornPaper(grow(line, 0, -fontSize * 0.03), s + 1)), fillPaint(color === PAPER ? '#F1EADC' : color)),
      ]);
    case 'tape':
      return perLine(fontSize * 0.14, (line) => withShadow(pathOf(tape(line)), fillPaint(color, 0.9), fontSize * 0.6));
    default:
      return [];
  }
}

// 강조한 단어의 글자가 놓인 자리
function wordAreas(paragraph: SkParagraph, text: string, marks: number[], size: number): Area[] {
  const lines = paragraph.getLineMetrics();
  return partsOf(text)
    .filter(({ word }) => word !== null && marks.includes(word))
    .flatMap(({ start, end }) => paragraph.getRectsForRange(start, end))
    .map(({ x, y, width, height }) => {
      const middle = y + height / 2;
      const line = lines.find(({ baseline, ascent, descent }) => middle >= baseline - ascent && middle <= baseline + descent);
      const baseline = line?.baseline ?? y + height * 0.8;
      return { x, y: baseline - size * 0.86, width, height: size * 1.04 };
    });
}

function emphasize(look: LabelLook, areas: Area[], words: string[], seed: number): { under: Shape[]; over: Shape[] } {
  const accent = look.accent!;
  const size = look.fontSize;
  const each = (draw: (area: Area, seed: number, word: string) => Shape[]) =>
    areas.flatMap((area, i) => draw(area, seed + i * 53, words[i] ?? ''));
  const line = strokePaint(accent, size * 0.13);
  switch (look.emphasis) {
    case 'marker':
      return {
        under: each((area, s) => [shape(pathOf(markerBand(grow(area, size * 0.1, size * 0.03), s)), fillPaint(accent))]),
        over: [],
      };
    case 'cutout':
      return {
        under: each((area, s) => withShadow(pathOf(cutPaper(grow(area, size * 0.14, size * 0.12), s)), fillPaint(accent), size)),
        over: [],
      };
    case 'underline':
      return { under: [], over: each((area, s) => [shape(pathOf(handLine(grow(area, 0, size * 0.07), s)), line)]) };
    case 'ring':
      return {
        under: [],
        over: each((area, s) => [
          shape(pathOf(handRing(grow(area, size * 0.26, size * 0.14), s)), strokePaint(accent, size * 0.08)),
        ]),
      };
    case 'dots':
      return {
        under: [],
        over: each((area, _s, word) => {
          const count = [...word].filter((ch) => /[\p{L}\p{N}]/u.test(ch)).length;
          const step = area.width / Math.max(1, [...word].length);
          return Array.from({ length: count }, (_, i) =>
            shape(Skia.Path.Circle(area.x + step * (i + 0.5), area.y - size * 0.1, size * 0.12), fillPaint(accent)),
          );
        }),
      };
    default:
      return { under: [], over: [] };
  }
}

export function makeLabel(text: string, look: LabelLook, fontMgr: SkTypefaceFontProvider): Label {
  const { style, fontSize, color, font, emphasis = 'color', accent = INK } = look;
  const display = toDisplayText(text);
  const seed = seedOf(text);
  const marks = look.marks ?? [];
  const onFill = LINED_STYLES.includes(style) || style === 'bubble' || style === 'pen';
  const base: TextLook = {
    fontSize,
    font,
    // 흰 스티커에는 흰 글자를 쓸 수 없다
    color: onFill ? contrastOf(color) : style === 'sticker' && color === PAPER ? INK : color,
    ...(marks.length > 0 && ROOMY_EMPHASES.includes(emphasis) && { lineHeight: ROOMY }),
    ...(LINED_STYLES.includes(style) && { lineHeight: LINED }),
  };

  // 바탕을 깐 단어는 바탕 위에서 읽히는 색으로 쓰고 테두리와 그림자를 두지 않는다
  const covered = emphasis === 'marker' || emphasis === 'cutout';
  const inked = covered ? contrastOf(accent) : emphasis === 'color' || emphasis === 'big' ? accent : base.color;
  const scale = emphasis === 'big' ? BIG : emphasis === 'cutout' ? 1.14 : 1;
  const gap = emphasis === 'cutout' ? 0.16 : emphasis === 'marker' || emphasis === 'ring' ? 0.1 : 0;
  const mark: MarkLook | null = marks.length > 0 ? { marks, color: inked, scale, gap: gap * fontSize } : null;

  const fill = makeParagraph(display, base, fontMgr, mark, {
    shadow: style === 'shadow',
    crayon: style === 'crayon',
    plainMark: covered,
  });
  const outline = (stroke: string, width: number, shift = 0, down = shift, only: Ink = {}): Layer => {
    const ink = { plainMark: covered, ...only, stroke: fontSize * width };
    const marking = mark && { ...mark, color: stroke };
    return { paragraph: makeParagraph(display, { ...base, color: stroke }, fontMgr, marking, ink), dx: shift, dy: down };
  };
  const layers: Layer[] = [];
  if (style === 'outline') layers.push(outline(contrastOf(color), 0.16));
  if (style === 'thin') layers.push(outline(contrastOf(color), 0.07));
  if (style === 'glow') {
    const light = contrastOf(color) === INK ? color : PAPER;
    layers.push(outline(light, 0.2, 0, 0, { blur: fontSize * 0.08 }), outline(contrastOf(color), 0.05));
  }
  if (style === 'crayon') {
    const ink = { crayon: true, stroke: fontSize * 0.03, plainMark: covered };
    layers.push({ paragraph: makeParagraph(display, base, fontMgr, mark, ink), dx: 0, dy: 0 });
  }
  if (style === 'sticker') {
    // 흰 테두리에 묻히는 밝은 글자에만 가는 먹선을 두른다
    const only = { plain: contrastOf(base.color) !== INK, plainMark: covered || contrastOf(inked) !== INK };
    layers.push(outline('rgba(0, 0, 0, 0.28)', 0.46, 0, fontSize * 0.07), outline(PAPER, 0.44), outline(INK, 0.14, 0, 0, only));
  }
  if (style === 'pop') {
    const step = fontSize * 0.05;
    layers.push(outline(INK, 0.16, step * 2), outline(INK, 0.16, step), outline(INK, 0.16));
  }
  // 바탕과 밝기가 비슷한 강조 글자에는 테두리를 둘러 읽히게 한다
  if (onFill && !covered && inked !== base.color && contrastOf(inked) === base.color) {
    layers.push(outline(contrastOf(inked), 0.14, 0, 0, { plain: true }));
  }
  layers.push({ paragraph: fill, dx: 0, dy: 0 });

  const areas = mark ? wordAreas(fill, display, marks, fontSize * scale * (fontOf(font).grow ?? 1)) : [];
  const words = mark ? partsOf(text).flatMap(({ part, word }) => (word !== null && marks.includes(word) ? [part] : [])) : [];
  const { under, over } = emphasize({ ...look, emphasis, accent }, areas, words, seed);
  return {
    under: [...backdrop(look, fill, seed), ...under],
    layers,
    over,
    width: fill.getLongestLine(),
    height: fill.getHeight(),
  };
}

export function drawShapes(canvas: SkCanvas, shapes: Shape[]) {
  'worklet';
  for (const { path, paint, dx, dy } of shapes) {
    canvas.translate(dx, dy);
    canvas.drawPath(path, paint);
    canvas.translate(-dx, -dy);
  }
}

export function drawLabel(canvas: SkCanvas, { under, layers, over }: Label, x: number, y: number) {
  'worklet';
  canvas.save();
  canvas.translate(x, y);
  drawShapes(canvas, under);
  for (const { paragraph, dx, dy } of layers) paragraph.paint(canvas, dx, dy);
  drawShapes(canvas, over);
  canvas.restore();
}
