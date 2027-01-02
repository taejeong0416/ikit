import { DEFAULT_LOOK, type Look } from './color';
import type { Overlay } from './overlays';
import type { Sound } from './sounds';
import { keepMarks, wordsOf, type Emphasis, type LabelStyle } from './labels';
import { DEFAULT_FONT, type FontKey } from './textFonts';
import { formatDay } from './timeline';
import type { Transition } from './transition';

// 숫자는 미리보기에서 끌어 옮긴 자막 가운데의 높이(0-1)
export type CaptionPosition = 'top' | 'middle' | 'bottom' | number;
export type CaptionSize = 'small' | 'medium' | 'large';

export type Ratio = '9:16' | '4:5' | '3:4' | '1:1';

// file과 thumbs는 릴스 폴더 안의 파일 이름이다
export type Media = {
  id: string;
  kind: 'video' | 'image';
  file: string;
  duration: number;
  thumbs: string[];
  thumbEvery: number;
};
// x와 y는 화면 크기에 대한 비율로 가운데에서 옮긴 거리, rotation은 도
export type Frame = {
  scale: number;
  x: number;
  y: number;
  rotation: number;
  flip: boolean;
  fit: 'cover' | 'contain';
  backdrop: 'black' | 'blur';
};
export type ClipMotion = 'none' | 'zoomIn' | 'zoomOut';
// start와 end는 원본 영상의 시각(초). transition은 다음 클립으로 넘어가는 전환이다
export type Clip = {
  id: string;
  mediaId: string;
  start: number;
  end: number;
  muted: boolean;
  // 원본 소리에 대한 비율(0-1)
  volume: number;
  speed: number;
  frame: Frame;
  look: Look;
  motion: ClipMotion;
  transition: Transition | null;
};
export type Caption = {
  id: string;
  clipId: string;
  start: number;
  end: number;
  text: string;
  style: LabelStyle;
  position: CaptionPosition;
  size: CaptionSize;
  font: FontKey;
  color: string;
  // 강조한 단어의 차례와 강조하는 모양, 색
  marks: number[];
  emphasis: Emphasis;
  accent: string;
};
export type CaptionLook = Omit<Caption, 'id' | 'clipId' | 'start' | 'end' | 'text' | 'marks'>;
// 클립의 원본 시각. 클립을 옮겨도 같은 장면을 가리킨다
export type Spot = { clipId: string; at: number };
// 인스타그램에 붙일 캡션. ai는 AI가 처음 쓴 글이고 used는 그때 참고한 줄이다
export type Post = { text: string; ai: string; used: string[] };
export const NO_POST: Post = { text: '', ai: '', used: [] };
export type Project = {
  id: string;
  name: string;
  // 협찬과 연결하지 않은 릴스는 null이다
  dealId: string | null;
  ratio: Ratio;
  // 표지로 쓸 장면. 고르지 않으면 첫 장면이다
  cover: Spot | null;
  media: Media[];
  clips: Clip[];
  captions: Caption[];
  overlays: Overlay[];
  sounds: Sound[];
  // 편집 가이드에서 직접 체크한 항목
  checked: string[];
  post: Post;
};

export type Selection = null | { type: 'clip' | 'caption' | 'overlay' | 'sound'; id: string };
export type Range = { id: string; start: number; end: number };
export type Edge = 'start' | 'end';

export const FRAME_SECONDS = 1 / 30;
export const MIN_CLIP_SECONDS = 0.5;
export const MIN_CAPTION_SECONDS = 0.5;
export const NEW_CAPTION_SECONDS = 2;
export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const IMAGE_SECONDS = 3;
const FREEZE_SECONDS = 2;

export const RATIO_SIZE: Record<Ratio, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '4:5': { width: 1080, height: 1350 },
  '3:4': { width: 1080, height: 1440 },
  '1:1': { width: 1080, height: 1080 },
};

export const DEFAULT_FRAME: Frame = {
  scale: 1,
  x: 0,
  y: 0,
  rotation: 0,
  flip: false,
  fit: 'cover',
  backdrop: 'black',
};
export const CLIP_DEFAULTS: Omit<Clip, 'id' | 'mediaId' | 'start' | 'end'> = {
  muted: false,
  volume: 1,
  speed: 1,
  frame: DEFAULT_FRAME,
  look: DEFAULT_LOOK,
  motion: 'none',
  transition: null,
};
export const CAPTION_DEFAULTS: CaptionLook = {
  style: 'outline',
  position: 'bottom',
  size: 'medium',
  font: DEFAULT_FONT,
  color: '#FFFFFF',
  emphasis: 'color',
  accent: '#FFE14D',
};

let lastId = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(lastId++).toString(36)}`;

// 사진은 앞뒤 어느 쪽으로도 늘릴 수 있게 긴 원본의 가운데를 쓴다
const spanOf = (media: Media, seconds: number) => {
  if (media.kind === 'video') return { start: 0, end: media.duration };
  const start = (media.duration - seconds) / 2;
  return { start, end: start + seconds };
};
const clipOf = (media: Media, seconds = IMAGE_SECONDS): Clip => ({
  ...CLIP_DEFAULTS,
  id: newId('c'),
  mediaId: media.id,
  ...spanOf(media, seconds),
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
  return {
    id,
    name,
    dealId: deal?.id ?? null,
    ratio: '9:16',
    cover: null,
    media,
    clips: media.map((m) => clipOf(m)),
    captions: [],
    overlays: [],
    sounds: [],
    checked: [],
    post: NO_POST,
  };
}

export const clipLength = (clip: Clip) => (clip.end - clip.start) / clip.speed;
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
        start: range.start + (Math.max(caption.start, clip.start) - clip.start) / clip.speed,
        end: range.start + (Math.min(caption.end, clip.end) - clip.start) / clip.speed,
      }))
      .sort((a, b) => a.start - b.start);
  });
}

// 재생선이 놓인 자막
export function captionAt(project: Project, time: number): Caption | undefined {
  const range = captionRanges(project).find((r) => time >= r.start && time < r.end);
  return range && project.captions.find((c) => c.id === range.id);
}

// 재생선보다 앞에서 시작하는 마지막 자막이나 뒤에서 시작하는 첫 자막. 재생선이 놓인 자막은 뺀다
export function captionBeside(project: Project, time: number, step: -1 | 1): Range | undefined {
  const ranges = captionRanges(project);
  return step > 0 ? ranges.find((r) => r.start > time) : ranges.filter((r) => r.end <= time).at(-1);
}

export function clipIndexAt(project: Project, time: number): number {
  const ranges = clipRanges(project);
  const index = ranges.findIndex((range) => time < range.end);
  return index < 0 ? ranges.length - 1 : index;
}

// 타임라인 시각에 나오는 원본의 시각
export const sourceTime = (project: Project, index: number, time: number) =>
  project.clips[index].start + (time - clipRanges(project)[index].start) * project.clips[index].speed;

export function addMedia(project: Project, media: Media[], time: number): { project: Project; firstId: string } {
  const clips = media.map((m) => clipOf(m));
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
  const min = MIN_CLIP_SECONDS * clip.speed;
  return at - clip.start >= min && clip.end - at >= min;
}

// 클립을 나누거나 합칠 때 얹은 요소, 소리, 커버가 가리키는 클립을 바꾼다
function moveToClip(project: Project, matches: (spot: Spot) => boolean, clipId: string): Project {
  const move = <T extends Spot>(spot: T): T => (matches(spot) ? { ...spot, clipId } : spot);
  return {
    ...project,
    overlays: project.overlays.map(move),
    sounds: project.sounds.map((sound) => (sound.clipId === null ? sound : move(sound))),
    cover: project.cover && move(project.cover),
  };
}

export function splitClip(project: Project, time: number): Project {
  if (!canSplit(project, time)) return project;
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const right: Clip = { ...clip, id: newId('c'), start: at };
  const clips = [...project.clips];
  clips.splice(index, 1, { ...clip, end: at, transition: null }, right);
  // 나눈 자리에 걸친 자막은 양쪽에 남긴다
  const captions = project.captions.flatMap((caption) => {
    if (caption.clipId !== clip.id || caption.end <= at) return [caption];
    if (caption.start >= at) return [{ ...caption, clipId: right.id }];
    return [
      { ...caption, end: at },
      { ...caption, id: newId('t'), clipId: right.id, start: at },
    ];
  });
  return { ...moveToClip(project, (spot) => spot.clipId === clip.id && spot.at >= at, right.id), clips, captions };
}

// 재생선 앞이나 뒤를 지울 수 있는지. 남는 쪽이 0.5초 이상이고 지울 것이 한 프레임 이상이어야 한다
export function canCut(project: Project, time: number, side: Edge): boolean {
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const [removed, kept] = side === 'start' ? [at - clip.start, clip.end - at] : [clip.end - at, at - clip.start];
  return removed >= FRAME_SECONDS * clip.speed && kept >= MIN_CLIP_SECONDS * clip.speed;
}

// side가 start면 재생선 앞을, end면 뒤를 지운다
export function cutClip(project: Project, time: number, side: Edge): Project {
  if (!canCut(project, time, side)) return project;
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  return trimClip(project, clip.id, side, (at - clip[side]) / clip.speed);
}

// 자르기로 다시 맞춘 경계는 조금 어긋날 수 있어 한 프레임까지 이어진 것으로 본다
const JOIN_TOLERANCE = FRAME_SECONDS;

const joins = (left: Clip | undefined, right: Clip | undefined) =>
  left !== undefined &&
  right !== undefined &&
  left.mediaId === right.mediaId &&
  left.speed === right.speed &&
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
  const merged: Clip = { ...left, end: right.end, transition: right.transition };

  // 클립 밖으로 잘려 나가 보이지 않던 부분은 버려서 합친 뒤에 겹치지 않게 한다
  const visible = (clip: Clip) =>
    project.captions
      .filter((c) => c.clipId === clip.id && c.end > clip.start && c.start < clip.end)
      .map((c) => ({ ...c, clipId: left.id, start: Math.max(c.start, clip.start), end: Math.min(c.end, clip.end) }));
  const before = visible(left);
  const after = visible(right);
  const a = before.find((c) => c.end === left.end);
  const b = after.find((c) => c.start === right.start);
  const same = a && b && a.text === b.text && shapeKey(a) === shapeKey(b);
  const captions = same
    ? [...before.map((c) => (c === a ? { ...a, end: b.end } : c)), ...after.filter((c) => c !== b)]
    : [...before, ...after];

  const clips = [...project.clips];
  clips.splice(at, 2, merged);
  return {
    project: {
      ...moveToClip(project, (spot) => spot.clipId === right.id, left.id),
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
  const min = MIN_CLIP_SECONDS * clip.speed;
  const moved = delta * clip.speed;
  const next =
    edge === 'start'
      ? { ...clip, start: clamp(clip.start + moved, 0, clip.end - min) }
      : { ...clip, end: clamp(clip.end + moved, clip.start + min, media.duration) };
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

// index는 이 클립을 뺀 나머지 사이의 자리다
export function placeClip(project: Project, id: string, index: number): Project {
  const clip = project.clips.find((c) => c.id === id);
  if (!clip) return project;
  const clips = project.clips.filter((c) => c.id !== id);
  clips.splice(index, 0, clip);
  return { ...project, clips };
}

export function deleteClip(project: Project, id: string): Project {
  if (project.clips.length <= 1) return project;
  const clips = project.clips.filter((clip) => clip.id !== id);
  // 영상 전체에 나오는 요소는 남은 첫 컷에 다시 붙인다
  const first = { clipId: clips[0].id, at: clips[0].start };
  return {
    ...project,
    clips,
    captions: project.captions.filter((caption) => caption.clipId !== id),
    overlays: project.overlays.flatMap((o) => (o.clipId !== id ? [o] : o.whole ? [{ ...o, ...first }] : [])),
    sounds: project.sounds.filter((sound) => sound.clipId !== id),
    cover: project.cover?.clipId === id ? null : project.cover,
  };
}

export function updateClip(
  project: Project,
  id: string,
  patch: Partial<Pick<Clip, 'speed' | 'volume' | 'muted' | 'frame' | 'look' | 'motion' | 'transition'>>,
): Project {
  return { ...project, clips: project.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) };
}

// 빨라져도 클립이 0.5초보다 짧아지지 않을 때만 바꿀 수 있다
export const canSpeed = (clip: Clip, speed: number) => (clip.end - clip.start) / speed >= MIN_CLIP_SECONDS;

export function applyClipToAll(project: Project, id: string, key: 'look' | 'transition' | 'volume'): Project {
  const from = project.clips.find((c) => c.id === id);
  if (!from) return project;
  const patch = key === 'volume' ? { volume: from.volume, muted: from.muted } : { [key]: from[key] };
  return { ...project, clips: project.clips.map((c) => ({ ...c, ...patch })) };
}

export function duplicateClip(project: Project, id: string): { project: Project; id: string } {
  const index = project.clips.findIndex((c) => c.id === id);
  const copy = { ...project.clips[index], id: newId('c') };
  const captions = project.captions
    .filter((c) => c.clipId === id)
    .map((c) => ({ ...c, id: newId('t'), clipId: copy.id }));
  const clips = [...project.clips];
  clips.splice(index + 1, 0, copy);
  return { project: { ...project, clips, captions: [...project.captions, ...captions] }, id: copy.id };
}

// 길이와 꾸민 내용은 두고 원본만 바꾼다. 새 영상이 짧으면 그만큼 줄어든다
export function replaceClip(project: Project, id: string, media: Media): Project {
  const clip = project.clips.find((c) => c.id === id);
  if (!clip) return project;
  const speed = media.kind === 'image' ? 1 : clip.speed;
  const { start, end } = spanOf(media, clipLength(clip));
  const next = { ...clip, mediaId: media.id, speed, start, end: Math.min(end, start + clipLength(clip) * speed) };
  // 자막과 얹은 요소가 클립의 같은 자리에 남게 원본 시각을 옮긴다
  const rebase = (at: number) => start + ((at - clip.start) / clip.speed) * speed;
  return {
    ...project,
    media: [...project.media, media],
    clips: project.clips.map((c) => (c.id === id ? next : c)),
    captions: project.captions.map((c) =>
      c.clipId === id ? { ...c, start: rebase(c.start), end: rebase(c.end) } : c,
    ),
    overlays: project.overlays.map((o) => (o.clipId === id ? { ...o, at: rebase(o.at) } : o)),
    sounds: project.sounds.map((s) => (s.clipId === id ? { ...s, at: rebase(s.at) } : s)),
  };
}

// 재생선 자리에 멈춘 장면을 넣는다. 나눌 수 없는 자리면 가까운 클립 경계에 넣는다
export function addFreeze(project: Project, time: number, media: Media): { project: Project; id: string } {
  const index = clipIndexAt(project, time);
  const range = clipRanges(project)[index];
  const split = splitClip(project, time);
  const before = split === project && time - range.start < range.end - time;
  const { frame, look } = project.clips[index];
  const still = { ...clipOf(media, FREEZE_SECONDS), frame, look };
  const clips = [...split.clips];
  clips.splice(before ? index : index + 1, 0, still);
  return {
    project: { ...split, media: split.media.includes(media) ? split.media : [...split.media, media], clips },
    id: still.id,
  };
}

export function toggleMute(project: Project, id: string): Project {
  return {
    ...project,
    // 0%로 줄여서 꺼진 소리는 원래 크기로 켠다
    clips: project.clips.map((c) => (c.id === id ? { ...c, muted: !c.muted, volume: c.volume || 1 } : c)),
  };
}

export const lookOf = ({ style, position, size, font, color, emphasis, accent }: Caption): CaptionLook => ({
  style,
  position,
  size,
  font,
  color,
  emphasis,
  accent,
});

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

const shapeKey = (caption: Caption) => JSON.stringify([lookOf(caption), caption.marks]);

export function canAddCaption(project: Project, time: number): boolean {
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const span = freeSpan(project, clip, at);
  return span !== null && span.max - span.min >= MIN_CAPTION_SECONDS * clip.speed;
}

export function addCaption(project: Project, time: number, text: string): { project: Project; id: string | null } {
  const trimmed = text.trim();
  if (trimmed === '' || !canAddCaption(project, time)) return { project, id: null };
  const index = clipIndexAt(project, time);
  const clip = project.clips[index];
  const at = sourceTime(project, index, time);
  const { min, max } = freeSpan(project, clip, at)!;
  const end = Math.min(at + NEW_CAPTION_SECONDS * clip.speed, max);
  // 새 자막은 앞 자막의 모양을 따른다
  const last = project.captions[project.captions.length - 1];
  const caption: Caption = {
    id: newId('t'),
    clipId: clip.id,
    start: Math.max(min, Math.min(at, end - MIN_CAPTION_SECONDS * clip.speed)),
    end,
    text: trimmed,
    marks: [],
    ...(last ? lookOf(last) : CAPTION_DEFAULTS),
  };
  return { project: { ...project, captions: [...project.captions, caption] }, id: caption.id };
}

export function editCaption(
  project: Project,
  id: string,
  patch: Partial<CaptionLook & Pick<Caption, 'text' | 'marks'>>,
): Project {
  const text = patch.text?.trim();
  if (text === '') return deleteCaption(project, id);
  return {
    ...project,
    captions: project.captions.map((c) =>
      c.id === id ? { ...c, marks: keepMarks(c.text, text ?? c.text, c.marks), ...patch, text: text ?? c.text } : c,
    ),
  };
}

// 잘려 나간 부분을 뺀 자막의 원본 구간
const visibleSpan = (caption: Caption, clip: Clip) => ({
  start: Math.max(caption.start, clip.start),
  end: Math.min(caption.end, clip.end),
});

export function trimCaption(project: Project, id: string, edge: Edge, delta: number): Project {
  const caption = project.captions.find((c) => c.id === id);
  const clip = caption && project.clips.find((c) => c.id === caption.clipId);
  if (!caption || !clip) return project;
  const { start, end } = visibleSpan(caption, clip);
  const span = freeSpan(project, clip, (start + end) / 2, id);
  if (!span) return project;
  const min = MIN_CAPTION_SECONDS * clip.speed;
  const moved = delta * clip.speed;
  const next =
    edge === 'start'
      ? { start: clamp(start + moved, span.min, Math.max(span.min, end - min)), end }
      : { start, end: clamp(end + moved, Math.min(span.max, start + min), span.max) };
  return { ...project, captions: project.captions.map((c) => (c.id === id ? { ...c, ...next } : c)) };
}

// 커서와 가장 가까운 띄어쓰기에서 나누고, 시간은 글자 수에 맞춰 나눈다. 나눌 수 없으면 이유를 돌려준다
export function splitCaption(
  project: Project,
  id: string,
  text: string,
  cursor: number,
): { project: Project; text: string } | 'word' | 'short' {
  const edited = editCaption(project, id, { text });
  const caption = edited.captions.find((c) => c.id === id);
  const clip = caption && edited.clips.find((c) => c.id === caption.clipId);
  const gap = [...text.matchAll(/\s+/g)]
    .map(({ index, 0: blank }) => ({ index, end: index + blank.length }))
    .filter(({ index, end }) => text.slice(0, index).trim() !== '' && text.slice(end).trim() !== '')
    .sort((a, b) => Math.abs(a.index - cursor) - Math.abs(b.index - cursor))[0];
  if (!caption || !clip || !gap) return 'word';
  const { start, end } = visibleSpan(caption, clip);
  const min = MIN_CAPTION_SECONDS * clip.speed;
  if (end - start < 2 * min) return 'short';
  const left = text.slice(0, gap.index).trim();
  const right = text.slice(gap.end).trim();
  const at = clamp(start + ((end - start) * left.length) / (left.length + right.length), start + min, end - min);
  const words = wordsOf(left).length;
  const halves = [
    { ...caption, text: left, start, end: at, marks: caption.marks.filter((mark) => mark < words) },
    {
      ...caption,
      id: newId('t'),
      text: right,
      start: at,
      end,
      marks: caption.marks.filter((mark) => mark >= words).map((mark) => mark - words),
    },
  ];
  return { project: { ...edited, captions: edited.captions.flatMap((c) => (c.id === id ? halves : [c])) }, text: left };
}

// 같은 컷의 다음 자막을 이어 붙인다. 모양은 앞 자막을 따르고, 이어 붙일 자막이 없으면 null이다
export function joinCaption(project: Project, id: string, text: string): { project: Project; text: string } | null {
  const edited = editCaption(project, id, { text });
  const caption = edited.captions.find((c) => c.id === id);
  const clip = caption && edited.clips.find((c) => c.id === caption.clipId);
  if (!caption || !clip) return null;
  const next = edited.captions
    .filter((c) => c.clipId === clip.id && c.start >= caption.end && c.start < clip.end)
    .sort((a, b) => a.start - b.start)[0];
  if (!next) return null;
  const words = wordsOf(caption.text).length;
  const joined = {
    ...caption,
    text: `${caption.text} ${next.text}`,
    end: next.end,
    marks: [...caption.marks, ...next.marks.map((mark) => mark + words)],
  };
  return {
    project: { ...edited, captions: edited.captions.filter((c) => c !== next).map((c) => (c.id === id ? joined : c)) },
    text: joined.text,
  };
}

export function applyLookToAll(project: Project, id: string): Project {
  const from = project.captions.find((c) => c.id === id);
  if (!from) return project;
  return { ...project, captions: project.captions.map((c) => ({ ...c, ...lookOf(from) })) };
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

export function spotTime(project: Project, spot: Spot): number {
  const index = project.clips.findIndex((clip) => clip.id === spot.clipId);
  const clip = project.clips[index];
  return clipRanges(project)[index].start + (clamp(spot.at, clip.start, clip.end) - clip.start) / clip.speed;
}

export const coverTime = (project: Project) => (project.cover ? spotTime(project, project.cover) : 0);

export function sceneAt(project: Project, time: number): string {
  const index = clipIndexAt(project, time);
  const media = project.media.find((m) => m.id === project.clips[index].mediaId)!;
  return thumbAt(media, sourceTime(project, index, time));
}

// 영상과 소리의 구성이 바뀌었는지 가리는 값. 자막이나 색만 바뀌면 그대로다
export const compositionKey = (project: Project) =>
  JSON.stringify([
    project.clips.map((c) => [c.id, c.mediaId, c.start, c.end, c.muted, c.volume, c.speed, c.transition?.seconds]),
    project.sounds.map(({ wave, name, ...sound }) => sound),
  ]);
