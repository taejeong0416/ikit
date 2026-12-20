import type { VideoComposition } from '@azzapp/react-native-skia-video';

import { clipLength, clipRanges, RATIO_SIZE, totalDuration, type Project, type Ratio } from '../editor/project';
import { soundRanges } from '../editor/sounds';
import { cutsOf } from '../editor/transition';

const FPS = 30;
const MAX_LONG_SIDE = 1920;

// 전환에 걸친 클립은 앞뒤로 더 읽는다. 원본이 끝난 뒤에는 디코더가 마지막 프레임을 준다.
// 소리는 자른 구간만 낸다.
// 사진 클립은 그리기 함수가 그리므로 넣지 않는다
export function buildComposition(project: Project, pathOf: (file: string) => string): VideoComposition {
  const cuts = cutsOf(project);
  const ranges = clipRanges(project);
  const items = project.clips.flatMap((clip, i): VideoComposition['items'] => {
    const media = project.media.find((m) => m.id === clip.mediaId)!;
    if (media.kind === 'image') return [];
    const { id, start, speed } = clip;
    const path = pathOf(media.file);
    const lead = Math.min((cuts[i - 1]?.seconds ?? 0) / 2, start / speed);
    const tail = (cuts[i]?.seconds ?? 0) / 2;
    const video = {
      id,
      path,
      compositionStartTime: ranges[i].start - lead,
      startTime: start - lead * speed,
      duration: lead + clipLength(clip) + tail,
      speed,
      audio: false,
      maxLongSide: MAX_LONG_SIDE,
    };
    if (clip.muted) return [video];
    const sound = {
      kind: 'audio' as const,
      id: `${id}:sound`,
      path,
      compositionStartTime: ranges[i].start,
      startTime: start,
      duration: clipLength(clip),
      speed,
      volume: clip.volume,
    };
    return [video, sound];
  });
  const sounds = soundRanges(project).map(({ id, start, end }) => {
    const { file, from, volume, fadeIn, fadeOut } = project.sounds.find((s) => s.id === id)!;
    return {
      kind: 'audio' as const,
      id,
      path: pathOf(file),
      compositionStartTime: start,
      startTime: from,
      duration: end - start,
      volume,
      audioFadeIn: fadeIn,
      audioFadeOut: fadeOut,
    };
  });
  return { items: [...items, ...sounds], duration: totalDuration(project) };
}

export function exportBitRate(width: number, height: number, fps: number): number {
  return Math.round(width * height * fps * 0.15);
}

export function exportOptions(ratio: Ratio) {
  const { width, height } = RATIO_SIZE[ratio];
  return { width, height, frameRate: FPS, codec: 'h264' as const, bitRate: exportBitRate(width, height, FPS) };
}

export type ExportState =
  | { status: 'idle' }
  | { status: 'exporting'; completed: number; total: number }
  | { status: 'done'; path: string }
  | { status: 'failed'; message: string };

export type ExportAction =
  | { type: 'start' }
  | { type: 'progress'; completed: number; total: number }
  | { type: 'done'; path: string }
  | { type: 'fail'; message: string };

export function exportReducer(state: ExportState, action: ExportAction): ExportState {
  switch (action.type) {
    case 'start':
      if (state.status === 'exporting') return state;
      return { status: 'exporting', completed: 0, total: 0 };
    case 'progress':
      if (state.status !== 'exporting') return state;
      return { status: 'exporting', completed: action.completed, total: action.total };
    case 'done':
      return { status: 'done', path: action.path };
    case 'fail':
      return { status: 'failed', message: action.message };
  }
}

export function toFilePath(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}
