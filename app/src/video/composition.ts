import type { VideoComposition } from '@azzapp/react-native-skia-video';

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const CAPTION_WIDTH = 960;
export const CAPTION_FONT_SIZE = 56;
export const CAPTION_BOX_OPACITY = 0.6;

const FPS = 30;
const MAX_LONG_SIDE = 1920;

export type ClipInput = { id: string; path: string; start: number; end: number; muted: boolean };

export function buildComposition(clips: ClipInput[]): VideoComposition {
  let at = 0;
  const items = clips.map(({ id, path, start, end, muted }) => {
    const duration = end - start;
    const item = {
      id,
      path,
      compositionStartTime: at,
      startTime: start,
      duration,
      audio: !muted,
      maxLongSide: MAX_LONG_SIDE,
    };
    at += duration;
    return item;
  });
  return { items, duration: at };
}

export function exportBitRate(width: number, height: number, fps: number): number {
  return Math.round(width * height * fps * 0.15);
}

export function exportOptions() {
  return {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    frameRate: FPS,
    codec: 'h264' as const,
    bitRate: exportBitRate(CANVAS_WIDTH, CANVAS_HEIGHT, FPS),
  };
}

export function coverRect(srcWidth: number, srcHeight: number, dstWidth: number, dstHeight: number) {
  'worklet';
  if (srcWidth * dstHeight > dstWidth * srcHeight) {
    const width = (srcHeight * dstWidth) / dstHeight;
    return { x: (srcWidth - width) / 2, y: 0, width, height: srcHeight };
  }
  const height = (srcWidth * dstHeight) / dstWidth;
  return { x: 0, y: (srcHeight - height) / 2, width: srcWidth, height };
}

export function clipIndexAt(composition: VideoComposition, time: number): number {
  'worklet';
  let index = 0;
  for (let i = 0; i < composition.items.length; i++) {
    if (time >= composition.items[i].compositionStartTime) index = i;
  }
  return index;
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
