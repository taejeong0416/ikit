import {
  PathOp,
  Skia,
  TextAlign,
  type SkCanvas,
  type SkPaint,
  type SkParagraph,
  type SkPath,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import {
  blurStroke,
  crayonPaint,
  drawShapes,
  fillPaint,
  pathOf,
  shape,
  strokePaint,
  type Layer,
  type Shape,
} from './drawLabel';
import { chatBubble, clover, penCloud, seedOf, spiral, star } from './shapes';
import { familiesOf } from './textFonts';
import { layoutTitle, titleOf, type LineLook, type TitleLine } from './titles';

// 글자 줄. x와 y는 글자 기준선의 가운데
type Line = { layers: Layer[]; x: number; y: number; scaleX: number; scaleY: number; skew: number };
// 가운데가 (0, 0)이다
export type Title = { under: Shape[]; lines: Line[]; over: Shape[]; width: number; height: number };

// 화면 폭을 100으로 본 길이를 가로 1080 좌표로 바꾼다
const UNIT = 10.8;
const SIDE = 3;
// 고른 제목의 틀과 글자 사이
const FRAME = 2;
const BASELINE = 0.35;
// 줄을 바꾸지 않게 넉넉히 잡은 폭
const ENDLESS = 8000;

function paragraphOf(text: string, look: LineLook, fontMgr: SkTypefaceFontProvider, paint: SkPaint): SkParagraph {
  const builder = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Left, maxLines: 1 }, fontMgr);
  const fontSize = look.size * UNIT;
  const style = {
    color: Skia.Color(look.color),
    fontSize,
    fontFamilies: familiesOf(look.font),
    letterSpacing: (look.spacing ?? 0) * fontSize,
  };
  builder.pushStyle(style, paint).addText(text).pop();
  const paragraph = builder.build();
  paragraph.layout(ENDLESS);
  return paragraph;
}

function backOf(look: LineLook, text: string, center: number, y: number, width: number, height: number): Shape[] {
  const { kind, color } = look.back!;
  const area = { x: center - width / 2, y: y - height / 2, width, height };
  if (kind === 'block') return [shape(Skia.Path.Rect(area), fillPaint(color))];
  if (kind === 'mine' || kind === 'yours') return [shape(pathOf(chatBubble(area, kind === 'mine')), fillPaint(color))];
  const cloud = pathOf(penCloud(area, seedOf(text)));
  return kind === 'paperPen'
    ? [shape(cloud, fillPaint(color)), shape(cloud, strokePaint(look.color, 0.55 * UNIT))]
    : [shape(cloud, fillPaint(color))];
}

function lineOf({ text, look, y }: TitleLine, fontMgr: SkTypefaceFontProvider): { line: Line; back: Shape[]; reach: number } {
  const { size, color, strokes = [], stretch = 1, left, right, back } = look;
  const fontSize = size * UNIT;
  const paint = (width = 0, blur = 0, stroke = color) => {
    if (look.crayon) return crayonPaint(stroke, fontSize, width);
    if (blur > 0) return blurStroke(stroke, width, blur);
    return width > 0 ? strokePaint(stroke, width) : fillPaint(stroke);
  };
  const fill = paragraphOf(text, look, fontMgr, paint());
  const wide = fill.getLongestLine() * stretch;
  const padding = (back?.padding ?? 0) * UNIT;
  const room = (left !== undefined ? 100 - SIDE - left : right !== undefined ? right - SIDE : 100 - 2 * SIDE) * UNIT;
  // 긴 줄은 화면 폭에 맞게 줄인다
  const fit = Math.min(1, room / (wide + 2 * padding));
  const width = (wide + 2 * padding) * fit;
  const center =
    (left !== undefined ? left * UNIT + width / 2 : right !== undefined ? right * UNIT - width / 2 : 50 * UNIT) - 50 * UNIT;
  const baseline = fill.getLineMetrics()[0]?.baseline ?? fontSize;
  // 마지막 글자 뒤에도 붙는 글자 사이를 뺀다
  const at = { dx: -(fill.getLongestLine() - (look.spacing ?? 0) * fontSize) / 2, dy: -baseline };
  const layers = [
    ...strokes.map(({ color: stroke, width: w, blur = 0 }) => ({
      ...at,
      paragraph: paragraphOf(text, look, fontMgr, paint(w * UNIT, blur * UNIT, stroke)),
    })),
    { ...at, paragraph: fill },
  ];
  return {
    line: {
      layers,
      x: center,
      y: y * UNIT + fontSize * BASELINE * fit,
      scaleX: stretch * fit,
      scaleY: fit,
      skew: Math.tan(((look.slant ?? 0) * Math.PI) / 180),
    },
    back: back ? backOf(look, text, center, y * UNIT, width, back.height * UNIT * fit) : [],
    reach: Math.abs(center) + width / 2,
  };
}

const both = (one: SkPath, two: SkPath) => Skia.Path.MakeFromOp(one, two, PathOp.Intersect) ?? one;

// 비스듬한 줄무늬. 방향이 다른 것을 겹치면 체크무늬가 된다
function stripes(cx: number, cy: number, size: number, step: number, turn: number): SkPath {
  const count = Math.ceil(size / step);
  const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
  const bars = Array.from({ length: 2 * count }, (_, i) => {
    const from = (i - count) * step;
    const corners = [
      [from, -size],
      [from + step / 2, -size],
      [from + step / 2, size],
      [from, size],
    ].map(([a, b]) => `${(cx + a * ux - b * uy).toFixed(1)} ${(cy + a * uy + b * ux).toFixed(1)}`);
    return `M${corners.join(' L')} Z`;
  });
  return pathOf(bars.join(' '));
}

// 작은 별과 점을 늘어놓은 장식 줄. 글꼴에 없는 기호라 그림으로 그린다
function garland(y: number, paint: SkPaint, reach: number): Shape[] {
  const marks = [0.9, 0.35, 1.5, 0.35, 0.7, 0.35, 2.1, 0.35, 0.7, 0.35, 1.5, 0.35, 0.9];
  return marks.map((size, i) => {
    const x = ((i / (marks.length - 1)) * 2 - 1) * reach * UNIT;
    const lift = (i % 4 === 2 ? -0.6 : 0.3) * UNIT;
    const path = size < 0.5 ? Skia.Path.Circle(x, y + lift, size * UNIT) : pathOf(star(x, y + lift, size * UNIT, 0.3, 4));
    return shape(path, paint);
  });
}

// 디자인마다 글 둘레에 더하는 그림. top과 bottom은 첫 줄과 마지막 줄의 가운데
function decorate(design: string, top: number, bottom: number): { under: Shape[]; over: Shape[]; above: number; below: number } {
  const x = (value: number) => (value - 50) * UNIT;
  const none = { under: [], over: [], above: 0, below: 0 };
  switch (design) {
    case 'latin':
      return { ...none, under: garland(top - 13 * UNIT, fillPaint('#FFFFFF'), 24), above: 7 };
    case 'mixed': {
      const dots = strokePaint('#FFFFFF', 0.5 * UNIT);
      dots.setPathEffect(Skia.PathEffect.MakeDash([0.1, 0.9 * UNIT], 0));
      const [high, low] = [top - 12 * UNIT, bottom + 6 * UNIT];
      return {
        under: [
          ...garland(top - 15 * UNIT, fillPaint('#FFE3EC'), 18),
          shape(pathOf(clover(x(18), high, 0.72 * UNIT, 0.3)), dots),
          shape(pathOf(clover(x(83), low, 0.78 * UNIT, -0.2)), dots),
        ],
        over: [],
        above: 14,
        below: 5,
      };
    }
    case 'puffy': {
      const [sx, sy] = [x(17), top - 5 * UNIT];
      const body = pathOf(star(sx, sy, 6.6 * UNIT, 0.48, 5, -0.24));
      const [wx, wy] = [x(85), bottom + 17 * UNIT];
      const curl = Skia.Path.Stroke(pathOf(spiral(wx, wy, 0.92 * UNIT)), { width: 2.9 * UNIT, cap: 1 });
      const check = fillPaint('#F1E66E', 0.65);
      return {
        under: [
          shape(body, fillPaint('#FBF6A9')),
          shape(both(body, stripes(sx, sy, 8 * UNIT, 1.5 * UNIT, 0.2)), check),
          shape(both(body, stripes(sx, sy, 8 * UNIT, 1.5 * UNIT, 0.2 + Math.PI / 2)), check),
          ...(curl
            ? [
                shape(curl, fillPaint('#EFF7E6')),
                shape(both(curl, stripes(wx, wy, 11 * UNIT, 1.7 * UNIT, 0.5)), fillPaint('#A9CFA0')),
              ]
            : []),
        ],
        over: [],
        above: 8,
        below: 18,
      };
    }
    case 'rays': {
      const orange = strokePaint('#F08A12', 1.35 * UNIT);
      const lines = [-62, -32, 0, 32, 62].map((degree, i) => {
        const angle = (degree * Math.PI) / 180;
        const spot = (r: number) => `${(Math.sin(angle) * r * UNIT).toFixed(1)} ${(top - (2 + Math.cos(angle) * r) * UNIT).toFixed(1)}`;
        return shape(pathOf(`M${spot(i % 2 ? 6.2 : 5.8)} L${spot(i === 2 ? 11 : 10)}`), orange);
      });
      return { ...none, over: lines, above: 10 };
    }
    default:
      return none;
  }
}

// 끄는 동안 같은 제목을 다시 배치하지 않는다
const MAX_TITLES = 40;
const titles = new WeakMap<SkTypefaceFontProvider, Map<string, Title>>();

export function makeTitle(design: string, text: string, fontMgr: SkTypefaceFontProvider): Title {
  const made = titles.get(fontMgr) ?? new Map<string, Title>();
  titles.set(fontMgr, made);
  const key = `${design}\n${text}`;
  const before = made.get(key);
  if (before) return before;

  const { lines, height } = layoutTitle(design, text);
  const parts = lines.map((line) => lineOf(line, fontMgr));
  const { sheetFrom, box } = titleOf(design);
  const listed = sheetFrom === undefined ? [] : lines.filter(({ index }) => index >= sheetFrom);
  const sheet = listed.map(({ y, look }) => [y - look.height / 2, y + look.height / 2]);
  const top = Math.min(...sheet.flat()) * UNIT;
  const bottom = Math.max(...sheet.flat()) * UNIT;
  const first = (lines[0]?.y ?? 0) * UNIT;
  const last = (lines.at(-1)?.y ?? 0) * UNIT;
  const extra = decorate(design, first, last);

  // 세로 가운데가 0이 되게 옮긴다
  const middle = ((height + extra.below - extra.above) * UNIT) / 2;
  const move = (shapes: Shape[]) => shapes.map((item) => ({ ...item, dy: item.dy - middle }));
  const paper = sheet.length > 0 ? [shape(Skia.Path.Rect({ x: -42.4 * UNIT, y: top, width: 84.8 * UNIT, height: bottom - top }), fillPaint('#FFFFFF', 0.72))] : [];
  const reach = Math.max(0, ...parts.map((part) => part.reach)) + (box?.side ?? 0) * UNIT;
  const edge = box?.edge ?? 0;
  const tall = (height + 2 * edge) * UNIT;
  const round = box?.round ? tall / 2 : 0;
  const wrap =
    box && parts.length > 0
      ? [
          shape(
            Skia.Path.RRect({ rect: { x: -reach, y: -edge * UNIT, width: 2 * reach, height: tall }, rx: round, ry: round }),
            fillPaint(box.color, box.opacity),
          ),
        ]
      : [];
  const title = {
    under: move([...extra.under, ...wrap, ...paper, ...parts.flatMap(({ back }) => back)]),
    lines: parts.map(({ line }) => ({ ...line, y: line.y - middle })),
    over: move(extra.over),
    width: 2 * (Math.max(reach, paper.length > 0 ? 42.4 * UNIT : 0) + FRAME * UNIT),
    height: (height + extra.above + extra.below + 2 * (edge + FRAME)) * UNIT,
  };
  if (made.size >= MAX_TITLES) made.clear();
  made.set(key, title);
  return title;
}

export function drawTitle(canvas: SkCanvas, { under, lines, over }: Title) {
  'worklet';
  drawShapes(canvas, under);
  for (const { layers, x, y, scaleX, scaleY, skew } of lines) {
    canvas.save();
    canvas.translate(x, y);
    canvas.skew(skew, 0);
    canvas.scale(scaleX, scaleY);
    for (const { paragraph, dx, dy } of layers) paragraph.paint(canvas, dx, dy);
    canvas.restore();
  }
  drawShapes(canvas, over);
}
