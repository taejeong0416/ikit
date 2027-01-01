import { applyPinch, filmSize, hitBox, normalizeDegrees, pinchOf, SCALE_LIMIT, underReels, type Box } from '../geometry';

const box = (id: string, patch: Partial<Box> = {}): Box => ({
  id,
  x: 500,
  y: 500,
  width: 400,
  height: 100,
  scale: 1,
  rotation: 0,
  ...patch,
});
const still = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };
const view = { width: 300, height: 500 };

describe('hitBox', () => {
  test('겹치면 위에 있는 것을 고르고, 밖이면 null이다', () => {
    expect(hitBox([box('a'), box('b')], { x: 600, y: 500 })).toBe('b');
    expect(hitBox([box('a')], { x: 900, y: 500 })).toBeNull();
  });

  test('돌린 요소는 돌아간 모양대로 닿는다', () => {
    const turned = [box('a', { rotation: 90 })];
    expect(hitBox(turned, { x: 500, y: 680 })).toBe('a');
    expect(hitBox(turned, { x: 680, y: 500 })).toBeNull();
  });
});

describe('filmSize', () => {
  test('보통 휴대폰에서 세로 영상은 220x391이다', () => {
    expect(filmSize(9 / 16, { width: 360, height: 800 })).toEqual({ width: 220, height: 391 });
  });

  test('낮은 화면에서는 줄고, 넓은 영상은 화면 폭 안에 든다', () => {
    expect(filmSize(9 / 16, { width: 360, height: 640 }).height).toBeLessThan(640 / 2);
    const square = filmSize(1, { width: 360, height: 820 });
    expect(square.width).toBe(square.height);
    expect(square.width).toBeLessThan(360 * 0.75);
  });
});

describe('손가락 조작', () => {
  test('한 손가락은 옮기기만 한다', () => {
    const pinch = pinchOf([{ x: 10, y: 10 }], [{ x: 70, y: 110 }]);
    expect(applyPinch(still, pinch, view, 0.5)).toEqual({ x: 0.7, y: 0.7, scale: 1, rotation: 0 });
  });

  test('두 손가락은 벌린 만큼 키우고 돌린 만큼 돌린다', () => {
    const from = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    const to = [
      { x: 50, y: -100 },
      { x: 50, y: 100 },
    ];
    const next = applyPinch(still, pinchOf(from, to), view, 0.5);
    expect(next.scale).toBeCloseTo(2);
    expect(next.rotation).toBe(90);
    expect(next.x).toBe(0.5);
  });

  test('가운데와 수평 근처에서는 딱 맞춘다', () => {
    const near = { x: 0.6, y: 0.2, scale: 1, rotation: 0 };
    const next = applyPinch(near, { dx: -29, dy: 0, scale: 1, rotation: 3 }, view, 0.5);
    expect([next.x, next.rotation]).toEqual([0.5, 0]);
  });

  test('크기는 정한 범위를 벗어나지 않는다', () => {
    const grow = (scale: number) => applyPinch(still, { dx: 0, dy: 0, scale, rotation: 0 }, view, 0.5).scale;
    expect([grow(0.001), grow(100)]).toEqual([SCALE_LIMIT.min, SCALE_LIMIT.max]);
  });

  test('각도는 -180에서 180 사이로 맞춘다', () => {
    expect([190, -190, 360, 180].map(normalizeDegrees)).toEqual([-170, 170, 0, 180]);
  });
});

test('릴스의 계정 이름과 버튼에 가리는 자리를 가린다', () => {
  const canvas = { width: 1080, height: 1920 };
  const under = (patch: Partial<Box>) => underReels(box('a', patch), canvas);
  expect(under({ x: 540, y: 960 })).toBe(false);
  expect(under({ x: 540, y: 280 })).toBe(true);
  expect(under({ x: 540, y: 1450 })).toBe(true);
  // 오른쪽 버튼은 아래쪽 절반에만 있다
  expect(under({ x: 800, y: 600 })).toBe(false);
  expect(under({ x: 800, y: 1100 })).toBe(true);
  // 세우면 위아래로 길어진다
  expect(under({ x: 540, y: 1300, rotation: 90 })).toBe(true);
});
