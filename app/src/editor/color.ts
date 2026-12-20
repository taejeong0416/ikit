export type FilterKey = 'none' | 'clear' | 'warm' | 'cool' | 'film' | 'vivid' | 'soft' | 'mono';
export type AdjustKey = 'brightness' | 'contrast' | 'saturation' | 'warmth';
// strength는 0-1, 보정 값은 -1에서 1 사이
export type Look = { filter: FilterKey; strength: number } & Record<AdjustKey, number>;

export const DEFAULT_LOOK: Look = {
  filter: 'none',
  strength: 1,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
};

export const ADJUSTS: { key: AdjustKey; label: string }[] = [
  { key: 'brightness', label: '밝기' },
  { key: 'contrast', label: '대비' },
  { key: 'saturation', label: '채도' },
  { key: 'warmth', label: '색온도' },
];

// Skia 색 행렬. 4행 5열이고 마지막 열은 더하는 값(0-1)
export type ColorMatrix = number[];

export const IDENTITY: ColorMatrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

// first 다음에 second를 적용한 행렬
export const chain = (first: ColorMatrix, second: ColorMatrix): ColorMatrix =>
  IDENTITY.map((_, i) => {
    const row = Math.floor(i / 5) * 5;
    const col = i % 5;
    let sum = col === 4 ? second[row + 4] : 0;
    for (let k = 0; k < 4; k++) sum += second[row + k] * first[k * 5 + col];
    return sum;
  });

const saturate = (s: number): ColorMatrix => {
  const [r, g, b] = [0.213 * (1 - s), 0.715 * (1 - s), 0.072 * (1 - s)];
  return [r + s, g, b, 0, 0, r, g + s, b, 0, 0, r, g, b + s, 0, 0, 0, 0, 0, 1, 0];
};
const gain = (r: number, g: number, b: number, lift = 0): ColorMatrix => [
  ...[r, 0, 0, 0, lift],
  ...[0, g, 0, 0, lift],
  ...[0, 0, b, 0, lift],
  ...[0, 0, 0, 1, 0],
];
// 중간 밝기를 기준으로 벌리거나 좁힌다
const contrast = (c: number) => gain(c, c, c, (1 - c) / 2);

export const FILTERS: { key: FilterKey; label: string; matrix: ColorMatrix }[] = [
  { key: 'none', label: '원본', matrix: IDENTITY },
  { key: 'clear', label: '맑게', matrix: chain(gain(1.06, 1.07, 1.1, 0.02), saturate(1.08)) },
  { key: 'warm', label: '따뜻하게', matrix: chain(gain(1.1, 1.02, 0.88, 0.01), saturate(1.05)) },
  { key: 'cool', label: '차갑게', matrix: chain(gain(0.92, 1, 1.12), saturate(0.95)) },
  { key: 'film', label: '필름', matrix: chain(chain(saturate(0.78), contrast(0.88)), gain(1.05, 1, 0.92, 0.03)) },
  { key: 'vivid', label: '선명하게', matrix: chain(saturate(1.35), contrast(1.1)) },
  { key: 'soft', label: '부드럽게', matrix: chain(contrast(0.84), gain(1.04, 1.02, 1.03, 0.04)) },
  { key: 'mono', label: '흑백', matrix: chain(saturate(0), contrast(1.08)) },
];

export function lookMatrix(look: Look): ColorMatrix {
  const { matrix } = FILTERS.find((filter) => filter.key === look.filter)!;
  const filtered = IDENTITY.map((v, i) => v + (matrix[i] - v) * look.strength);
  const bright = 1 + look.brightness * 0.35;
  return [
    gain(bright, bright, bright, look.brightness * 0.08),
    contrast(1 + look.contrast * 0.5),
    saturate(1 + look.saturation),
    gain(1 + look.warmth * 0.18, 1, 1 - look.warmth * 0.18),
  ].reduce(chain, filtered);
}

export const isPlain = (matrix: ColorMatrix) => matrix.every((v, i) => Math.abs(v - IDENTITY[i]) < 1e-6);
