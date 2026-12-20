import { formatDay } from './timeline';

export type CaptionStyle = 'box' | 'outline' | 'invert';
export type CaptionPosition = 'top' | 'middle' | 'bottom';
export type CaptionSize = 'small' | 'medium' | 'large';

// file과 thumbs는 릴스 폴더 안의 파일 이름이다
export type Media = {
  id: string;
  file: string;
  duration: number;
  thumbs: string[];
  thumbEvery: number;
};
// start와 end는 원본 영상의 시각(초)
export type Clip = { id: string; mediaId: string; start: number; end: number; muted: boolean };
export type Caption = {
  id: string;
  clipId: string;
  start: number;
  end: number;
  text: string;
  style: CaptionStyle;
  position: CaptionPosition;
  size: CaptionSize;
};
export type CaptionLook = Pick<Caption, 'style' | 'position' | 'size'>;
export type Project = {
  id: string;
  name: string;
  // 협찬과 연결하지 않은 릴스는 null이다
  dealId: string | null;
  media: Media[];
  clips: Clip[];
  captions: Caption[];
};

export type Selection = null | { type: 'clip' | 'caption'; id: string };
export type Range = { id: string; start: number; end: number };
export type Edge = 'start' | 'end';

export const FRAME_SECONDS = 1 / 30;
export const MIN_CLIP_SECONDS = 0.5;
export const MIN_CAPTION_SECONDS = 0.5;
export const NEW_CAPTION_SECONDS = 2;

let lastId = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(lastId++).toString(36)}`;

const clipOf = (media: Media): Clip => ({
  id: newId('c'),
  mediaId: media.id,
  start: 0,
  end: media.duration,
  muted: false,
});

// 같은 이름이 있으면 2부터 번호를 붙인다
export function freeName(base: string, taken: string[]): string {
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base} ${n}`;
  return name;
}

export function createProject(
  id: string,
  media: Media[],
  deal: { id: string; brand: string } | null,
  taken: string[] = [],
  now = new Date(),
): Project {
  const name = freeName(deal ? `${deal.brand} 릴스` : `${formatDay(now)} 릴스`, taken);
  return { id, name, dealId: deal?.id ?? null, media, clips: media.map(clipOf), captions: [] };
}

export const clipLength = (clip: Clip) => clip.end - clip.start;
export const totalDuration = (project: Project) => project.clips.reduce((sum, clip) => sum + clipLength(clip), 0);

export function clipRanges(project: Project): Range[] {
  let start = 0;
  return project.clips.map((clip) => {
    const range = { id: clip.id, start, end: start + clipLength(clip) };
    start = range.end;
    return range;
  });
}

// 타임라인에 보이는 자막 구간. 잘려 나간 장면에 있는 자막은 빠진다
export function captionRanges(project: Project): Range[] {
  return clipRanges(project).flatMap((range, i) => {
    const clip = project.clips[i];
    return project.captions
      .filter((caption) => caption.clipId === clip.id && caption.end > clip.start && caption.start < clip.end)
      .map((caption) => ({
        id: caption.id,
        start: range.start + Math.max(caption.start, clip.start) - clip.start,
        end: range.start + Math.min(caption.end, clip.end) - clip.start,
      }))
      .sort((a, b) => a.start - b.start);
  });
}

// 재생선이 놓인 자막
export function captionAt(project: Project, time: number): Caption | undefined {
  const range = captionRanges(project).find((r) => time >= r.start && time < r.end);
  return range && project.captions.find((c) => c.id === range.id);
}

export function clipIndexAt(project: Project, time: number): number {
  const ranges = clipRanges(project);
  const index = ranges.findIndex((range) => time < range.end);
  return index < 0 ? ranges.length - 1 : index;
}

const sourceTime = (project: Project, index: number, time: number) =>
  project.clips[index].start + time - clipRanges(project)[index].start;

export function addMedia(project: Project, media: Media[], time: number): { project: Project; firstId: string } {
  const clips = media.map(clipOf);
  const at = clipIndexAt(project, time) + 1;
  return {
    project: {
      ...project,
      media: [...project.media, ...media],
      clips: [...project.clips.slice(0, at), ...clips, ...project.clips.slice(at)],
    },
    firstId: clips[0].id,
  };
}

export function canSplit(project: Project, time: number): boolean {
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  return at - clip.start >= MIN_CLIP_SECONDS && clip.end - at >= MIN_CLIP_SECONDS;
}

export function splitClip(project: Project, time: number): Project {
  if (!canSplit(project, time)) return project;
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const right: Clip = { ...clip, id: newId('c'), start: at };
  const clips = [...project.clips];
  clips.splice(index, 1, { ...clip, end: at }, right);
  // 나눈 자리에 걸친 자막은 양쪽에 남긴다
  const captions = project.captions.flatMap((caption) => {
    if (caption.clipId !== clip.id || caption.end <= at) return [caption];
    if (caption.start >= at) return [{ ...caption, clipId: right.id }];
    return [
      { ...caption, end: at },
      { ...caption, id: newId('t'), clipId: right.id, start: at },
    ];
  });
  return { ...project, clips, captions };
}

// 재생선 앞이나 뒤를 지울 수 있는지. 남는 쪽이 0.5초 이상이고 지울 것이 한 프레임 이상이어야 한다
export function canCut(project: Project, time: number, side: Edge): boolean {
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const [removed, kept] = side === 'start' ? [at - clip.start, clip.end - at] : [clip.end - at, at - clip.start];
  return removed >= FRAME_SECONDS && kept >= MIN_CLIP_SECONDS;
}

// side가 start면 재생선 앞을, end면 뒤를 지운다
export function cutClip(project: Project, time: number, side: Edge): Project {
  if (!canCut(project, time, side)) return project;
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  return trimClip(project, clip.id, side, at - clip[side]);
}

// 자르기로 다시 맞춘 경계는 조금 어긋날 수 있어 한 프레임까지 이어진 것으로 본다
const JOIN_TOLERANCE = FRAME_SECONDS;

const joins = (left: Clip | undefined, right: Clip | undefined) =>
  left !== undefined &&
  right !== undefined &&
  left.mediaId === right.mediaId &&
  Math.abs(right.start - left.end) <= JOIN_TOLERANCE;

// 클립 앞뒤에서 원본이 이어지는 경계 가운데 재생선에 가까운 쪽의 왼쪽 클립 번호
function joinAt(project: Project, index: number, time: number): number | null {
  const { clips } = project;
  const range = clipRanges(project)[index];
  const before = joins(clips[index - 1], clips[index]);
  const after = joins(clips[index], clips[index + 1]);
  if (before && after) return time - range.start < range.end - time ? index - 1 : index;
  if (before) return index - 1;
  return after ? index : null;
}

// 클립을 고르지 않았으면 재생선이 놓인 클립을 합친다
export function mergeClip(project: Project, time: number, id?: string): { project: Project; id: string } | null {
  const index = id === undefined ? clipIndexAt(project, time) : project.clips.findIndex((clip) => clip.id === id);
  const at = joinAt(project, index, time);
  if (at === null) return null;
  const left = project.clips[at];
  const right = project.clips[at + 1];
  const merged: Clip = { ...left, end: right.end };

  // 클립 밖으로 잘려 나가 보이지 않던 부분은 버려서 합친 뒤에 겹치지 않게 한다
  const visible = (clip: Clip) =>
    project.captions
      .filter((c) => c.clipId === clip.id && c.end > clip.start && c.start < clip.end)
      .map((c) => ({ ...c, clipId: left.id, start: Math.max(c.start, clip.start), end: Math.min(c.end, clip.end) }));
  const before = visible(left);
  const after = visible(right);
  const a = before.find((c) => c.end === left.end);
  const b = after.find((c) => c.start === right.start);
  const same = a && b && a.text === b.text && a.style === b.style && a.position === b.position && a.size === b.size;
  const captions = same
    ? [...before.map((c) => (c === a ? { ...a, end: b.end } : c)), ...after.filter((c) => c !== b)]
    : [...before, ...after];

  const clips = [...project.clips];
  clips.splice(at, 2, merged);
  return {
    project: {
      ...project,
      clips,
      captions: [...project.captions.filter((c) => c.clipId !== left.id && c.clipId !== right.id), ...captions],
    },
    id: left.id,
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export function trimClip(project: Project, id: string, edge: Edge, delta: number): Project {
  const clip = project.clips.find((c) => c.id === id);
  const media = clip && project.media.find((m) => m.id === clip.mediaId);
  if (!clip || !media) return project;
  const next =
    edge === 'start'
      ? { ...clip, start: clamp(clip.start + delta, 0, clip.end - MIN_CLIP_SECONDS) }
      : { ...clip, end: clamp(clip.end + delta, clip.start + MIN_CLIP_SECONDS, media.duration) };
  return { ...project, clips: project.clips.map((c) => (c.id === id ? next : c)) };
}

export function moveClip(project: Project, id: string, delta: -1 | 1): Project {
  const from = project.clips.findIndex((clip) => clip.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= project.clips.length) return project;
  const clips = [...project.clips];
  [clips[from], clips[to]] = [clips[to], clips[from]];
  return { ...project, clips };
}

export function deleteClip(project: Project, id: string): Project {
  if (project.clips.length <= 1) return project;
  return {
    ...project,
    clips: project.clips.filter((clip) => clip.id !== id),
    captions: project.captions.filter((caption) => caption.clipId !== id),
  };
}

export function toggleMute(project: Project, id: string): Project {
  return { ...project, clips: project.clips.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c)) };
}

// 같은 클립에서 이 자막이 쓸 수 있는 원본 구간
function freeSpan(project: Project, clip: Clip, at: number, exceptId?: string) {
  let min = clip.start;
  let max = clip.end;
  for (const other of project.captions) {
    if (other.clipId !== clip.id || other.id === exceptId) continue;
    if (other.end <= at) min = Math.max(min, other.end);
    else if (other.start >= at) max = Math.min(max, other.start);
    else return null;
  }
  return { min, max };
}

export function canAddCaption(project: Project, time: number): boolean {
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const span = freeSpan(project, clip, at);
  return span !== null && span.max - span.min >= MIN_CAPTION_SECONDS;
}

export function addCaption(project: Project, time: number, text: string): { project: Project; id: string | null } {
  const trimmed = text.trim();
  if (trimmed === '' || !canAddCaption(project, time)) return { project, id: null };
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const { min, max } = freeSpan(project, clip, at)!;
  const end = Math.min(at + NEW_CAPTION_SECONDS, max);
  // 새 자막은 앞 자막의 모양을 따른다
  const last = project.captions[project.captions.length - 1];
  const caption: Caption = {
    id: newId('t'),
    clipId: clip.id,
    start: Math.max(min, Math.min(at, end - MIN_CAPTION_SECONDS)),
    end,
    text: trimmed,
    style: last?.style ?? 'box',
    position: last?.position ?? 'bottom',
    size: last?.size ?? 'medium',
  };
  return { project: { ...project, captions: [...project.captions, caption] }, id: caption.id };
}

export function editCaption(
  project: Project,
  id: string,
  patch: Partial<CaptionLook & { text: string }>,
): Project {
  const text = patch.text?.trim();
  if (text === '') return deleteCaption(project, id);
  return {
    ...project,
    captions: project.captions.map((c) => (c.id === id ? { ...c, ...patch, text: text ?? c.text } : c)),
  };
}

export function trimCaption(project: Project, id: string, edge: Edge, delta: number): Project {
  const caption = project.captions.find((c) => c.id === id);
  const clip = caption && project.clips.find((c) => c.id === caption.clipId);
  if (!caption || !clip) return project;
  // 클립에서 잘려 나간 부분은 빼고 본다
  const start = Math.max(caption.start, clip.start);
  const end = Math.min(caption.end, clip.end);
  const span = freeSpan(project, clip, (start + end) / 2, id);
  if (!span) return project;
  const next =
    edge === 'start'
      ? { start: clamp(start + delta, span.min, Math.max(span.min, end - MIN_CAPTION_SECONDS)), end }
      : { start, end: clamp(end + delta, Math.min(span.max, start + MIN_CAPTION_SECONDS), span.max) };
  return { ...project, captions: project.captions.map((c) => (c.id === id ? { ...c, ...next } : c)) };
}

export function applyLookToAll(project: Project, id: string): Project {
  const from = project.captions.find((c) => c.id === id);
  if (!from) return project;
  const { style, position, size } = from;
  return { ...project, captions: project.captions.map((c) => ({ ...c, style, position, size })) };
}

export function deleteCaption(project: Project, id: string): Project {
  return { ...project, captions: project.captions.filter((c) => c.id !== id) };
}

export const clampTime = (time: number, total: number) => clamp(time, 0, total);

// 재생선이 블록 밖에 있으면 블록의 시작으로 옮긴다
export function timeForSelection(block: Range, time: number): number {
  return time >= block.start && time <= block.end ? time : block.start;
}

// 원본 시각에 가장 가까운 장면 이미지
export function thumbAt(media: Media, time: number): string {
  const index = Math.floor(time / media.thumbEvery);
  return media.thumbs[clamp(index, 0, media.thumbs.length - 1)];
}

export function sceneAt(project: Project, time: number): string {
  const index = clipIndexAt(project, time);
  const media = project.media.find((m) => m.id === project.clips[index].mediaId)!;
  return thumbAt(media, sourceTime(project, index, time));
}

// 영상 구성이 바뀌었는지 가리는 값. 자막만 바뀌면 그대로다
export const clipsKey = (project: Project) =>
  project.clips.map((c) => `${c.id}:${c.mediaId}:${c.start}:${c.end}:${c.muted}`).join('|');
