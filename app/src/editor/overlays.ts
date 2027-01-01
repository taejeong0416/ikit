import {
  clipIndexAt,
  clipRanges,
  newId,
  sourceTime,
  spotTime,
  totalDuration,
  type Edge,
  type Project,
  type Range,
  type Spot,
} from './project';
import type { LabelStyle } from './labels';
import type { OverlayLoop } from './loops';
import { DEFAULT_FONT, type FontKey } from './textFonts';
import { isTag, type Put } from './titles';

// duration은 타임라인의 길이(초). whole이면 컷이 바뀌어도 영상의 처음부터 끝까지 나온다
export type Anchor = Spot & { id: string; duration: number; whole?: boolean };

export type OverlayMotion = 'none' | 'fade' | 'pop' | 'rise';
export type BlurShape = 'circle' | 'square' | 'wide';
export type Content =
  | { kind: 'text'; text: string; font: FontKey; color: string; style: LabelStyle }
  // 줄마다 모양이 정해진 제목
  | { kind: 'title'; design: string; text: string }
  | { kind: 'sticker'; name: string; color: string }
  | { kind: 'art'; name: string }
  | { kind: 'emoji'; text: string }
  // aspect는 가로를 세로로 나눈 값
  | { kind: 'photo'; file: string; aspect: number }
  | { kind: 'blur'; shape: BlurShape };
// x와 y는 화면 안의 가운데 위치(0-1), rotation은 도
export type Place = { x: number; y: number; scale: number; rotation: number };
export type Overlay = Anchor & Place & { motion: OverlayMotion; loop: OverlayLoop; content: Content };

export const MIN_OVERLAY_SECONDS = 0.3;
const NEW_OVERLAY_SECONDS = 3;

export const TEXT_DEFAULTS = { font: DEFAULT_FONT, color: '#FFFFFF', style: 'shadow' } as const;

export const OVERLAY_NAME: Record<Content['kind'], string> = {
  text: '텍스트',
  title: '제목',
  sticker: '스티커',
  art: '스티커',
  emoji: '이모지',
  photo: '사진',
  blur: '모자이크',
};
export const overlayName = (content: Content) =>
  content.kind === 'title' && isTag(content.design) ? '이름표' : OVERLAY_NAME[content.kind];

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function anchorRange(project: Project, anchor: Anchor): Range {
  const total = totalDuration(project);
  if (anchor.whole) return { id: anchor.id, start: 0, end: total };
  const start = Math.min(spotTime(project, anchor), total - MIN_OVERLAY_SECONDS);
  return { id: anchor.id, start, end: Math.min(start + anchor.duration, total) };
}

export const spotAt = (project: Project, time: number): Spot => {
  const index = clipIndexAt(project, time);
  return { clipId: project.clips[index].id, at: sourceTime(project, index, time) };
};

export function newAnchor(project: Project, time: number, prefix: string, seconds = NEW_OVERLAY_SECONDS): Anchor {
  const total = totalDuration(project);
  const start = clamp(time, 0, total - MIN_OVERLAY_SECONDS);
  return { id: newId(prefix), ...spotAt(project, start), duration: Math.min(seconds, total - start) };
}

export function moveAnchor<T extends Anchor>(project: Project, item: T, delta: number): T {
  if (item.whole) return item;
  const range = anchorRange(project, item);
  const length = range.end - range.start;
  const start = clamp(range.start + delta, 0, totalDuration(project) - length);
  return { ...item, ...spotAt(project, start), duration: length };
}

export function trimAnchor<T extends Anchor>(project: Project, item: T, edge: Edge, delta: number): T {
  const { start, end } = anchorRange(project, item);
  const next =
    edge === 'start'
      ? { start: clamp(start + delta, 0, end - MIN_OVERLAY_SECONDS), end }
      : { start, end: clamp(end + delta, start + MIN_OVERLAY_SECONDS, totalDuration(project)) };
  const whole = item.whole && next.start === start && next.end === end;
  return { ...item, ...spotAt(project, next.start), duration: next.end - next.start, ...(item.whole && { whole }) };
}

export function addOverlay(project: Project, time: number, content: Content, put: Put = {}): { project: Project; id: string } {
  const { x = 0.5, rotation = 0, toCut, whole } = put;
  const rest = toCut ? clipRanges(project)[clipIndexAt(project, time)].end - time : 0;
  const overlay: Overlay = {
    ...newAnchor(project, whole ? 0 : time, 'o', whole ? Infinity : Math.max(rest, NEW_OVERLAY_SECONDS)),
    ...(whole && { whole }),
    x,
    y: put.y ?? (content.kind === 'text' || content.kind === 'title' ? 0.3 : 0.45),
    scale: 1,
    rotation,
    motion: 'none',
    loop: 'none',
    content,
  };
  return { project: { ...project, overlays: [...project.overlays, overlay] }, id: overlay.id };
}

export function updateOverlay(project: Project, id: string, change: (overlay: Overlay) => Overlay): Project {
  return { ...project, overlays: project.overlays.map((o) => (o.id === id ? change(o) : o)) };
}

export const editContent = (project: Project, id: string, patch: Partial<Content>) =>
  updateOverlay(project, id, (o) => ({ ...o, content: { ...o.content, ...patch } as Content }));

export const deleteOverlay = (project: Project, id: string): Project => ({
  ...project,
  overlays: project.overlays.filter((o) => o.id !== id),
});

export function duplicateOverlay(project: Project, id: string): { project: Project; id: string } {
  const from = project.overlays.find((o) => o.id === id)!;
  const copy = { ...from, id: newId('o'), x: clamp(from.x + 0.06, 0, 1), y: clamp(from.y + 0.04, 0, 1) };
  return { project: { ...project, overlays: [...project.overlays, copy] }, id: copy.id };
}

// 목록의 뒤에 있을수록 위에 그린다
export const raiseOverlay = (project: Project, id: string): Project => ({
  ...project,
  overlays: [...project.overlays.filter((o) => o.id !== id), ...project.overlays.filter((o) => o.id === id)],
});

// 나타나고 사라지는 데 걸리는 시간
const MOTION_SECONDS = 0.3;

// since는 나타난 뒤 지난 시간, until은 사라질 때까지 남은 시간. dy는 화면 높이에 대한 비율
export function motionAt(motion: OverlayMotion, since: number, until: number) {
  'worklet';
  const p = Math.max(0, Math.min(1, Math.min(since, until) / MOTION_SECONDS));
  if (motion === 'none' || p === 1) return { alpha: 1, scale: 1, dy: 0 };
  const eased = 1 - (1 - p) * (1 - p);
  if (motion === 'pop') return { alpha: Math.min(1, p * 2), scale: 0.5 + 0.5 * eased + 0.12 * Math.sin(p * Math.PI), dy: 0 };
  return { alpha: eased, scale: 1, dy: motion === 'rise' ? (1 - eased) * 0.04 : 0 };
}
