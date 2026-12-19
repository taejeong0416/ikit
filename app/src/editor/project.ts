import { CAPTIONS } from '../video/composition';

export type CaptionStyle = 'box' | 'outline' | 'invert';
export type CaptionPosition = 'top' | 'middle' | 'bottom';

export type Caption = { text: string; style: CaptionStyle; position: CaptionPosition };
export type Clip = {
  id: string;
  sourceId: string;
  title: string;
  duration: number;
  caption: Caption;
};
export type Project = { id: string; name: string; clips: Clip[] };

export type Selection =
  | null
  | { type: 'clip'; clipId: string }
  | { type: 'caption'; clipId: string }
  | { type: 'ad' };

export type LoadStatus = 'loading' | 'failed' | 'ready';
export type ClipRange = { id: string; start: number; duration: number };

const CLIP_SECONDS = 5;
const SAMPLE_CAPTIONS = [
  '오늘은 새로 나온 립밤을 써 봤어요',
  '한 번만 발라도 하루 종일 촉촉해요',
  '가방에 쏙 넣고 다니기 좋아요',
];

function makeProject(id: string, name: string, texts: string[]): Project {
  return {
    id,
    name,
    clips: texts.map((text, i) => ({
      id: `${id}-clip${i + 1}`,
      sourceId: `${id}-${i + 1}`,
      title: `클립 ${i + 1}`,
      duration: CLIP_SECONDS,
      caption: { text, style: 'box', position: 'bottom' },
    })),
  };
}

export const createSampleProject = (): Project => makeProject('sample', '촉촉 립밤 릴스', SAMPLE_CAPTIONS);
export const createTestProject = (): Project => makeProject('test', '시험 클립', CAPTIONS);

// sourceId는 "종류-번호" 모양이다
export function clipFile(clip: Clip): string {
  const [kind, number] = clip.sourceId.split('-');
  return kind === 'sample' ? `video/sample/clip${number}.mp4` : `video/clip${number}.mp4`;
}

export function clipRanges(project: Project): ClipRange[] {
  let start = 0;
  return project.clips.map((clip) => {
    const range = { id: clip.id, start, duration: clip.duration };
    start += clip.duration;
    return range;
  });
}

export const totalDuration = (project: Project) =>
  project.clips.reduce((sum, clip) => sum + clip.duration, 0);

export function clipIndexAtTime(project: Project, time: number): number {
  const ranges = clipRanges(project);
  let index = 0;
  ranges.forEach((range, i) => {
    if (time >= range.start) index = i;
  });
  return index;
}

export function moveClip(project: Project, clipId: string, delta: -1 | 1): Project {
  const from = project.clips.findIndex((clip) => clip.id === clipId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= project.clips.length) return project;
  const clips = [...project.clips];
  [clips[from], clips[to]] = [clips[to], clips[from]];
  return { ...project, clips };
}

export function deleteClip(project: Project, clipId: string): Project {
  if (project.clips.length <= 1 || !project.clips.some((clip) => clip.id === clipId)) return project;
  return { ...project, clips: project.clips.filter((clip) => clip.id !== clipId) };
}

export function setCaption(project: Project, clipId: string, patch: Partial<Caption>): Project {
  let changed = false;
  const clips = project.clips.map((clip) => {
    if (clip.id !== clipId) return clip;
    const caption = {
      text: patch.text === undefined ? clip.caption.text : patch.text.trim(),
      style: patch.style ?? clip.caption.style,
      position: patch.position ?? clip.caption.position,
    };
    if (
      caption.text === clip.caption.text &&
      caption.style === clip.caption.style &&
      caption.position === clip.caption.position
    ) {
      return clip;
    }
    changed = true;
    return { ...clip, caption };
  });
  return changed ? { ...project, clips } : project;
}

export function timeAfterMove(project: Project, clipId: string): number {
  return clipRanges(project).find((range) => range.id === clipId)?.start ?? 0;
}

// 지운 자리에 온 클립의 시작, 마지막을 지웠으면 새 마지막 클립의 시작
export function timeAfterDelete(project: Project, deletedIndex: number): number {
  const ranges = clipRanges(project);
  return ranges[Math.min(deletedIndex, ranges.length - 1)]?.start ?? 0;
}

export function timeForSelection(
  block: { start: number; duration: number },
  time: number,
  total: number,
): number {
  const end = block.start + block.duration;
  const inside = time >= block.start && (time < end || (end >= total && time <= end));
  return inside ? time : block.start;
}

export const clampTime = (time: number, total: number) => Math.min(Math.max(time, 0), total);

export type ToolKey = 'caption' | 'clip' | 'forward' | 'backward' | 'delete' | 'text' | 'style' | 'position';
export type Tool = { key: ToolKey; label: string; enabled: boolean };

export function toolsFor(project: Project, selection: Selection): Tool[] {
  if (selection === null) {
    return [
      { key: 'caption', label: '자막', enabled: true },
      { key: 'clip', label: '클립', enabled: true },
    ];
  }
  if (selection.type === 'caption') {
    return [
      { key: 'text', label: '문구', enabled: true },
      { key: 'style', label: '스타일', enabled: true },
      { key: 'position', label: '위치', enabled: true },
    ];
  }
  if (selection.type === 'ad') return [];
  const index = project.clips.findIndex((clip) => clip.id === selection.clipId);
  const only = project.clips.length <= 1;
  return [
    { key: 'forward', label: '앞으로', enabled: index > 0 },
    { key: 'backward', label: '뒤로', enabled: index >= 0 && index < project.clips.length - 1 },
    { key: 'delete', label: '삭제', enabled: !only },
  ];
}

export function loadView(status: LoadStatus) {
  switch (status) {
    case 'loading':
      return { message: '영상 불러오는 중', retry: false, interactive: false };
    case 'failed':
      return { message: '영상을 불러오지 못했어요', retry: true, interactive: false };
    case 'ready':
      return { message: null, retry: false, interactive: true };
  }
}

export type SaveResult = { ok: true } | { ok: false; reason: string };

export function saveMessage(result: SaveResult): string {
  return result.ok ? '갤러리에 저장했어요' : `갤러리에 저장하지 못했어요: ${result.reason}`;
}
