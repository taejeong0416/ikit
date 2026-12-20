export type Area = { x: number; y: number; width: number; height: number };
type Point = [number, number];

// 같은 글에는 늘 같은 모양이 나오게 글에서 씨앗을 만든다
export function seedOf(text: string): number {
  let seed = 7;
  for (const ch of text) seed = (seed * 31 + ch.codePointAt(0)!) >>> 0;
  return seed;
}

// 0-1 사이의 수를 차례로 낸다
function randomOf(seed: number) {
  let state = seed || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

const at = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const polygon = (points: Point[]) => `M${points.map(at).join(' L')} Z`;

// 변을 step마다 나누고 안팎으로 amount까지 어긋나게 한다
function roughEdges({ x, y, width, height }: Area, step: number, amount: number, random: () => number): Point[] {
  const corners: Point[] = [
    [x, y],
    [x + width, y],
    [x + width, y + height],
    [x, y + height],
  ];
  const shift = () => (random() * 2 - 1) * amount;
  return corners.flatMap(([fromX, fromY], i) => {
    const [toX, toY] = corners[(i + 1) % 4];
    const count = Math.max(1, Math.round(Math.hypot(toX - fromX, toY - fromY) / step));
    return Array.from({ length: count }, (_, k): Point => {
      const part = k / count;
      return [fromX + (toX - fromX) * part + shift(), fromY + (toY - fromY) * part + shift()];
    });
  });
}

// 가위로 자른 종이
export const cutPaper = (area: Area, seed: number) =>
  polygon(roughEdges(area, 260, area.height * 0.05, randomOf(seed)));

// 손으로 찢은 종이
export const tornPaper = (area: Area, seed: number) =>
  polygon(roughEdges(area, area.height * 0.12, area.height * 0.035, randomOf(seed)));

// 양 끝이 톱니 모양인 테이프
export function tape({ x, y, width, height }: Area): string {
  const teeth = 6;
  const depth = height * 0.09;
  const side = (edge: number, inward: number, down: boolean): Point[] =>
    Array.from({ length: teeth * 2 + 1 }, (_, i) => {
      const part = i / (teeth * 2);
      return [edge + (i % 2 === 0 ? 0 : inward), y + height * (down ? part : 1 - part)];
    });
  return polygon([...side(x + width, -depth, true), ...side(x, depth, false)]);
}

// 왼쪽 아래에 꼬리가 달린 말풍선
export function bubble({ x, y, width, height }: Area): string {
  const r = Math.min(44, height / 2, width / 2);
  const right = x + width;
  const bottom = y + height;
  const tail = x + width * 0.28;
  return [
    `M${at([x + r, y])} H${(right - r).toFixed(1)}`,
    `A${r} ${r} 0 0 1 ${at([right, y + r])} V${(bottom - r).toFixed(1)}`,
    `A${r} ${r} 0 0 1 ${at([right - r, bottom])}`,
    `H${(tail + 34).toFixed(1)} L${at([tail - 14, bottom + 38])} L${at([tail - 4, bottom])} H${(x + r).toFixed(1)}`,
    `A${r} ${r} 0 0 1 ${at([x, bottom - r])} V${(y + r).toFixed(1)}`,
    `A${r} ${r} 0 0 1 ${at([x + r, y])} Z`,
  ].join(' ');
}

// 끝이 비스듬하고 위아래가 살짝 휜 형광펜 자국
export function markerBand({ x, y, width, height }: Area, seed: number): string {
  const random = randomOf(seed);
  const near = (size: number) => (random() - 0.5) * size;
  const lean = height * 0.1;
  const top = y + near(height * 0.08);
  const bottom = y + height + near(height * 0.08);
  return [
    `M${at([x + lean, top])}`,
    `Q${at([x + width / 2, y + near(height * 0.12)])} ${at([x + width + lean, y + near(height * 0.08)])}`,
    `L${at([x + width - lean, bottom])}`,
    `Q${at([x + width / 2, y + height + near(height * 0.12)])} ${at([x - lean, y + height + near(height * 0.08)])} Z`,
  ].join(' ');
}

// 한 번에 그은 밑줄
export function handLine({ x, y, width, height }: Area, seed: number): string {
  const random = randomOf(seed);
  const base = y + height;
  const lift = height * (0.05 + random() * 0.04);
  return [
    `M${at([x, base + lift * 0.4])}`,
    `C${at([x + width * 0.3, base - lift])} ${at([x + width * 0.65, base - lift * 0.6])} ${at([x + width, base + lift * 0.1])}`,
  ].join(' ');
}

// 처음과 끝이 살짝 엇갈리는 동그라미
export function handRing({ x, y, width, height }: Area, seed: number): string {
  const random = randomOf(seed);
  const cx = x + width / 2;
  const cy = y + height / 2;
  const points = Array.from({ length: 10 }, (_, i): Point => {
    const angle = -2.2 + (i * 2 * Math.PI * 1.06) / 9;
    const reach = 0.5 * (1 + (i / 9) * 0.07 + (random() - 0.5) * 0.03);
    return [cx + Math.cos(angle) * width * reach, cy + Math.sin(angle) * height * reach];
  });
  // 점 사이를 부드럽게 잇는다(Catmull-Rom)
  const curves = points.slice(0, -1).map((from, i) => {
    const to = points[i + 1];
    const before = points[i - 1] ?? from;
    const after = points[i + 2] ?? to;
    const c1: Point = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const c2: Point = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    return `C${at(c1)} ${at(c2)} ${at(to)}`;
  });
  return `M${at(points[0])} ${curves.join(' ')}`;
}
