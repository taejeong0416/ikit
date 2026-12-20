import { clipLength, clipRanges, type Project } from './project';

export type TransitionKind = 'dissolve' | 'black' | 'slide' | 'zoom';
export type Transition = { kind: TransitionKind; seconds: number };

export const TRANSITIONS: { key: TransitionKind; label: string }[] = [
  { key: 'dissolve', label: '겹치기' },
  { key: 'black', label: '검정으로' },
  { key: 'slide', label: '밀기' },
  { key: 'zoom', label: '확대' },
];
export const TRANSITION_SECONDS = { min: 0.2, max: 1, start: 0.5 };

// 클립 사이. 전환이 없으면 kind가 null이고 seconds가 0이다
export type Cut = { at: number; seconds: number; kind: TransitionKind | null };

// 전환은 경계를 가운데 두고 양쪽 클립에 반씩 걸치고, 짧은 클립보다 길어지지 않는다
export function cutsOf(project: Project): Cut[] {
  const ranges = clipRanges(project);
  return project.clips.slice(0, -1).map((clip, i) => {
    const at = ranges[i].end;
    if (!clip.transition) return { at, seconds: 0, kind: null };
    const seconds = Math.min(clip.transition.seconds, clipLength(clip), clipLength(project.clips[i + 1]));
    return { at, seconds, kind: clip.transition.kind };
  });
}

// x는 화면 너비에 대한 비율
export type Side = { alpha: number; x: number; scale: number };

// p는 전환이 지난 정도(0-1). 나가는 클립 위에 들어오는 클립을 그린다
export function blendAt(kind: TransitionKind, p: number): { from: Side; to: Side } {
  'worklet';
  if (kind === 'dissolve') return { from: { alpha: 1, x: 0, scale: 1 }, to: { alpha: p, x: 0, scale: 1 } };
  if (kind === 'black') {
    return {
      from: { alpha: Math.max(0, 1 - 2 * p), x: 0, scale: 1 },
      to: { alpha: Math.max(0, 2 * p - 1), x: 0, scale: 1 },
    };
  }
  const eased = p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p);
  if (kind === 'slide') return { from: { alpha: 1, x: -eased, scale: 1 }, to: { alpha: 1, x: 1 - eased, scale: 1 } };
  return { from: { alpha: 1, x: 0, scale: 1 + eased * 0.5 }, to: { alpha: eased, x: 0, scale: 1.5 - eased * 0.5 } };
}
