import { chain, DEFAULT_LOOK, FILTERS, IDENTITY, isPlain, lookMatrix, type Look } from '../color';

const paint = (look: Partial<Look>, [r, g, b]: number[]) => {
  const m = lookMatrix({ ...DEFAULT_LOOK, ...look });
  return [0, 5, 10].map((row) => m[row] * r + m[row + 1] * g + m[row + 2] * b + m[row + 4]);
};
const skin = [0.8, 0.6, 0.5];

test('필터와 보정이 없으면 원본 그대로다', () => {
  expect(isPlain(lookMatrix(DEFAULT_LOOK))).toBe(true);
  expect(isPlain(lookMatrix({ ...DEFAULT_LOOK, filter: 'mono', strength: 0 }))).toBe(true);
  expect(isPlain(lookMatrix({ ...DEFAULT_LOOK, brightness: 0.1 }))).toBe(false);
});

test('chain은 앞의 것을 먼저 적용한다', () => {
  const double = IDENTITY.map((v, i) => (i % 6 === 0 && i < 13 ? 2 : v));
  const lift = IDENTITY.map((v, i) => (i % 5 === 4 && i < 15 ? 0.1 : v));
  expect(chain(double, lift)[4]).toBeCloseTo(0.1);
  expect(chain(lift, double)[4]).toBeCloseTo(0.2);
});

test('밝기는 모두 올리고, 대비는 어두운 곳과 밝은 곳을 벌린다', () => {
  paint({ brightness: 0.5 }, skin).forEach((v, i) => expect(v).toBeGreaterThan(skin[i]));
  expect(paint({ contrast: 0.5 }, [0.2, 0.2, 0.2])[0]).toBeLessThan(0.2);
  expect(paint({ contrast: 0.5 }, [0.8, 0.8, 0.8])[0]).toBeGreaterThan(0.8);
});

test('채도를 끝까지 내리면 회색이 되고, 색온도를 올리면 붉어지고 파랑이 준다', () => {
  const [r, g, b] = paint({ saturation: -1 }, skin);
  expect(r).toBeCloseTo(g);
  expect(g).toBeCloseTo(b);
  const warm = paint({ warmth: 1 }, skin);
  expect(warm[0]).toBeGreaterThan(skin[0]);
  expect(warm[2]).toBeLessThan(skin[2]);
});

test('필터는 중간 회색을 크게 벗어나지 않고 투명도를 건드리지 않는다', () => {
  for (const { key, matrix } of FILTERS) {
    paint({ filter: key }, [0.5, 0.5, 0.5]).forEach((v) => expect(Math.abs(v - 0.5)).toBeLessThan(0.1));
    expect(matrix.slice(15)).toEqual([0, 0, 0, 1, 0]);
  }
});
