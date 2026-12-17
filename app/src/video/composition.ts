import type { VideoComposition } from '@azzapp/react-native-skia-video';

import { toDisplayText } from '../text/wordJoiner';

export const CAPTIONS = [
  '오늘은 새로 나온 립밤을 써 봤어요',
  'CapCut보다 편한 편집 앱으로 3개월간 꾸준히 써 봤어요',
  '진짜 좋아요 다음에 또 만나요',
];

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const CAPTION_WIDTH = 960;
export const CAPTION_FONT_SIZE = 56;
export const CAPTION_BOX_OPACITY = 0.6;

const FPS = 30;
const MAX_CLIPS = 3;
const MAX_LONG_SIDE = 1920;
const CAPTION_BOTTOM_MARGIN = 240;
const CAPTION_PADDING = 24;

export type ClipInput = { id: string; path: string; duration: number };

export function buildComposition(clips: ClipInput[], maxClipSeconds = 5): VideoComposition {
  if (clips.length === 0 || clips.length > MAX_CLIPS) {
    throw new Error(`클립은 1-${MAX_CLIPS}개여야 한다: ${clips.length}개`);
  }
  let start = 0;
  const items = clips.map((clip) => {
    if (!(clip.duration > 0)) {
      throw new Error(`클립 길이는 0보다 커야 한다: ${clip.id} ${clip.duration}`);
    }
    const duration = Math.min(clip.duration, maxClipSeconds);
    const item = {
      id: clip.id,
      path: clip.path,
      compositionStartTime: start,
      startTime: 0,
      duration,
      audio: true,
      maxLongSide: MAX_LONG_SIDE,
    };
    start += duration;
    return item;
  });
  return { items, duration: start };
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
  | { status: 'done'; elapsedMs: number; bytes: number; path: string }
  | { status: 'failed'; message: string };

export type ExportAction =
  | { type: 'start' }
  | { type: 'progress'; completed: number; total: number }
  | { type: 'done'; elapsedMs: number; bytes: number; path: string }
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
      return { status: 'done', elapsedMs: action.elapsedMs, bytes: action.bytes, path: action.path };
    case 'fail':
      return { status: 'failed', message: action.message };
  }
}

export type FontStatus = 'loading' | 'loaded' | 'failed';

export function exportButtonState(fontStatus: FontStatus, exporting: boolean) {
  if (fontStatus === 'loading') return { label: '글꼴 로드 중', enabled: false };
  if (fontStatus === 'failed') return { label: '글꼴 로드 실패', enabled: false };
  if (exporting) return { label: '내보내는 중', enabled: false };
  return { label: '내보내기', enabled: true };
}

export type SaveResult = { ok: true } | { ok: false; reason: string };

export function saveResultMessage(result: SaveResult): string {
  return result.ok ? '갤러리에 저장함' : `갤러리 저장 실패: ${result.reason}`;
}

export const formatSeconds = (ms: number) => (ms / 1000).toFixed(1);
export const formatMB = (bytes: number) => (bytes / 1_000_000).toFixed(1);
export const formatGiB = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);

export function exportStatusText(state: ExportState): string {
  switch (state.status) {
    case 'idle':
      return '';
    case 'exporting':
      return state.total === 0 ? '준비 중' : `${state.completed}/${state.total} 프레임`;
    case 'done':
      return `완료: ${formatSeconds(state.elapsedMs)} 초, ${formatMB(state.bytes)} MB, ${state.path}`;
    case 'failed':
      return `내보내기 실패: ${state.message}`;
  }
}

export function toFilePath(uri: string): string {
  return uri.startsWith('file://') ? uri.slice('file://'.length) : uri;
}

export function captionText(index: number): string {
  return toDisplayText(CAPTIONS[index]);
}

export function captionLayout(paragraphHeight: number) {
  'worklet';
  const y = CANVAS_HEIGHT - CAPTION_BOTTOM_MARGIN - paragraphHeight;
  const x = (CANVAS_WIDTH - CAPTION_WIDTH) / 2;
  return {
    paragraph: { x, y },
    box: {
      x: x - CAPTION_PADDING,
      y: y - CAPTION_PADDING,
      width: CAPTION_WIDTH + 2 * CAPTION_PADDING,
      height: paragraphHeight + 2 * CAPTION_PADDING,
    },
  };
}
