import type { Clip, Project } from './project';
import { keepSpans, restOf, type Span } from './silence';

// 컷 하나에서 말이 쉬는 곳. cuts는 원본 시각이다
export type Pause = { clip: Clip; cuts: Span[] };

export const isSpoken = (project: Project, clip: Clip) =>
  !clip.muted && project.media.find((m) => m.id === clip.mediaId)!.kind === 'video';

// 컷을 나눠도 같은 곳을 가리킨다
export const pauseKey = (clip: Clip, { start }: Span) => `${clip.mediaId}:${start.toFixed(1)}`;

// 지우지 않기로 한 곳을 뺀다
export const chosenOf = (pauses: Pause[], skipped: string[]): Pause[] =>
  pauses
    .map(({ clip, cuts }) => ({ clip, cuts: cuts.filter((cut) => !skipped.includes(pauseKey(clip, cut))) }))
    .filter(({ cuts }) => cuts.length > 0);

// 지우는 곳의 수와 줄어드는 시간
export const savedOf = (pauses: Pause[]) => ({
  count: pauses.reduce((sum, { cuts }) => sum + cuts.length, 0),
  seconds: pauses.reduce((sum, { clip, cuts }) => cuts.reduce((all, { start, end }) => all + (end - start) / clip.speed, sum), 0),
});

export const cutPauses = (project: Project, pauses: Pause[]): Project =>
  pauses.reduce((next, { clip, cuts }) => keepSpans(next, clip.id, restOf(clip, cuts)), project);
