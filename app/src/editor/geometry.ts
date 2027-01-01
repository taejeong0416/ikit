import type { Place } from './overlays';

export type Point = { x: number; y: number };
// 가운데 위치와 크기. 단위는 화면(캔버스) 좌표
export type Box = Place & { id: string; width: number; height: number };

// 9:16 영상이면 가로가 220dp다
const FILM_HEIGHT = 391;
const FILM_SHARE = 0.49;
const FILM_WIDTH_SHARE = 0.72;

// 완성 화면에서 영상을 보여 주는 크기. 낮은 화면에서는 글과 버튼 자리를 남긴다
export function filmSize(aspect: number, window: { width: number; height: number }) {
  const height = Math.min(FILM_HEIGHT, window.height * FILM_SHARE, (window.width * FILM_WIDTH_SHARE) / aspect);
  return { width: Math.round(height * aspect), height: Math.round(height) };
}

// 9:16 릴스에서 계정 이름과 버튼이 덮는 자리. 화면 크기에 대한 비율이고, 공식 수치가 없어 잰 값 가운데 넉넉한 것을 쓴다
export const REELS_COVER = { top: 250 / 1920, bottom: 450 / 1920, side: 140 / 1080, sideFrom: 1 / 2 };

export function underReels({ x, y, width, height, scale, rotation }: Box, canvas: { width: number; height: number }) {
  const angle = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle))];
  const halfWidth = ((width * cos + height * sin) * scale) / 2;
  const halfHeight = ((width * sin + height * cos) * scale) / 2;
  const bottom = (y + halfHeight) / canvas.height;
  return (
    (y - halfHeight) / canvas.height < REELS_COVER.top ||
    bottom > 1 - REELS_COVER.bottom ||
    (bottom > REELS_COVER.sideFrom && (x + halfWidth) / canvas.width > 1 - REELS_COVER.side)
  );
}

// 작은 요소도 손가락으로 고를 수 있게 넓히는 거리
const REACH = 40;
const SNAP_DISTANCE = 0.015;
const SNAP_DEGREES = 4;

// 점이 닿은 요소 가운데 가장 위에 있는 것
export function hitBox(boxes: Box[], point: Point): string | null {
  const hit = [...boxes].reverse().find((box) => {
    const angle = (-box.rotation * Math.PI) / 180;
    const dx = point.x - box.x;
    const dy = point.y - box.y;
    const x = dx * Math.cos(angle) - dy * Math.sin(angle);
    const y = dx * Math.sin(angle) + dy * Math.cos(angle);
    return (
      Math.abs(x) <= (box.width * box.scale) / 2 + REACH && Math.abs(y) <= (box.height * box.scale) / 2 + REACH
    );
  });
  return hit?.id ?? null;
}

export type Pinch = { dx: number; dy: number; scale: number; rotation: number };

const middle = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

// 손가락이 from에서 to로 움직이며 만든 이동, 확대, 회전
export function pinchOf(from: Point[], to: Point[]): Pinch {
  const a = middle(from);
  const b = middle(to);
  const move = { dx: b.x - a.x, dy: b.y - a.y, scale: 1, rotation: 0 };
  if (from.length < 2 || to.length < 2) return move;
  const gap = ([p, q]: Point[]) => Math.max(1, Math.hypot(q.x - p.x, q.y - p.y));
  const angle = ([p, q]: Point[]) => Math.atan2(q.y - p.y, q.x - p.x);
  return { ...move, scale: gap(to) / gap(from), rotation: ((angle(to) - angle(from)) * 180) / Math.PI };
}

export const SCALE_LIMIT = { min: 0.2, max: 5 };

const snap = (value: number, target: number, distance: number) =>
  Math.abs(value - target) <= distance ? target : value;

export function normalizeDegrees(degrees: number) {
  const turned = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return turned === -180 ? 180 : turned;
}

// center는 가운데를 뜻하는 값. 가운데와 직각 근처에서는 딱 맞춘다
export function applyPinch(place: Place, pinch: Pinch, view: { width: number; height: number }, center: number): Place {
  const rotation = normalizeDegrees(place.rotation + pinch.rotation);
  return {
    x: snap(place.x + pinch.dx / view.width, center, SNAP_DISTANCE),
    y: snap(place.y + pinch.dy / view.height, center, SNAP_DISTANCE),
    scale: Math.min(SCALE_LIMIT.max, Math.max(SCALE_LIMIT.min, place.scale * pinch.scale)),
    rotation: snap(rotation, Math.round(rotation / 90) * 90, SNAP_DEGREES),
  };
}
