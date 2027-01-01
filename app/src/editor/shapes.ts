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

// 붓펜으로 두른 듯 울퉁불퉁한 말풍선
export function penCloud({ x, y, width, height }: Area, seed: number): string {
  const random = randomOf(seed);
  const [a, b] = [random() * 7, random() * 7];
  const count = 28;
  const points = Array.from({ length: count }, (_, i): Point => {
    const angle = (i / count) * Math.PI * 2;
    const reach = 1 + 0.035 * Math.sin(angle * 3 + a) + 0.025 * Math.sin(angle * 5 + b);
    const side = (value: number) => Math.sign(value) * Math.abs(value) ** 0.62 * reach;
    return [x + width / 2 + (side(Math.cos(angle)) * width) / 2, y + height / 2 + (side(Math.sin(angle)) * height) / 2];
  });
  const middle = (i: number): Point => {
    const [from, to] = [points[i % count], points[(i + 1) % count]];
    return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  };
  return `M${at(middle(0))} ${points.map((_, i) => `Q${at(points[(i + 1) % count])} ${at(middle(i + 1))}`).join(' ')} Z`;
}

// 작은 꼬리가 한쪽 아래에 달린 둥근 대화 말풍선
export function chatBubble({ x, y, width, height }: Area, mine: boolean): string {
  const r = height / 2;
  const right = x + width;
  const middle = y + r;
  const pill = `M${at([x + r, y])} H${(right - r).toFixed(1)} A${r} ${r} 0 0 1 ${at([right - r, y + height])} H${(x + r).toFixed(1)} A${r} ${r} 0 0 1 ${at([x + r, y])} Z`;
  const [edge, inward] = mine ? [right, -1] : [x, 1];
  const tail: Point[] = [
    [edge + inward * r * 0.86, middle + r * 0.71],
    [edge + inward * r * 0.05, middle + r * 1.24],
    [edge + inward * r * 0.21, middle + r * 0.12],
  ];
  return `${pill} ${polygon(mine ? tail.reverse() : tail)}`;
}

// 뾰족한 끝이 points개인 별
export const star = (cx: number, cy: number, r: number, inner: number, points = 5, turn = 0) =>
  polygon(
    Array.from({ length: points * 2 }, (_, i): Point => {
      const angle = (i * Math.PI) / points - Math.PI / 2 + turn;
      const reach = i % 2 === 0 ? r : r * inner;
      return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
    }),
  );

// 바깥으로 풀리는 소용돌이
export const spiral = (cx: number, cy: number, size: number) =>
  `M${Array.from({ length: 91 }, (_, i) => {
    const angle = (i / 90) * Math.PI * 3.2;
    const reach = (0.9 + angle * 0.72) * size;
    return at([cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach]);
  }).join(' L')}`;

// 하트 잎 네 장을 붙인 클로버의 잎 하나. 둘레를 돌며 네 번 그린다
export function clover(cx: number, cy: number, size: number, turn: number): string {
  const leaf: Point[][] = [
    [[0, -0.8]],
    [[-2.6, -3.4], [-5.4, -5.6], [-3.6, -8.4]],
    [[-2.4, -10], [-0.6, -9.2], [0, -7.8]],
    [[0.6, -9.2], [2.4, -10], [3.6, -8.4]],
    [[5.4, -5.6], [2.6, -3.4], [0, -0.8]],
  ];
  return [0, 1, 2, 3]
    .map((i) => {
      const angle = turn + (i * Math.PI) / 2;
      const move = ([x, y]: Point): Point => [
        cx + (x * Math.cos(angle) - y * Math.sin(angle)) * size,
        cy + (x * Math.sin(angle) + y * Math.cos(angle)) * size,
      ];
      return leaf.map((points, k) => `${k === 0 ? 'M' : 'C'}${points.map((p) => at(move(p))).join(' ')}`).join(' ');
    })
    .join(' ');
}
