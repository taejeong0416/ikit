import { MIN_CLIP_SECONDS, newId, type Caption, type Clip, type Project, type Spot } from './project';

// 원본 영상의 시각(초)
export type Span = { start: number; end: number };

// 1초를 나누어 소리 크기를 재는 수
export const LEVEL_RATE = 20;
export const PAUSES = [0.3, 0.5, 1];

// 말소리와 쉬는 곳의 크기 차이가 이보다 작으면 쉬는 곳을 가릴 수 없다
const MIN_CONTRAST_DB = 15;
// 말끝이 잘리지 않게 말소리 앞뒤에 남기는 시간
const MARGIN_SECONDS = 0.1;
const MIN_CAPTION_PIECE_SECONDS = 0.1;

const percentile = (sorted: number[], ratio: number) => sorted[Math.floor((sorted.length - 1) * ratio)];

// 소리 크기(dB)가 조용한 쪽에 머무는 구간. from은 첫 값의 원본 시각이다
export function quietSpans(levels: number[], from: number): Span[] {
  if (levels.length === 0) return [];
  const sorted = [...levels].sort((a, b) => a - b);
  const low = percentile(sorted, 0.1);
  const high = percentile(sorted, 0.9);
  if (high - low < MIN_CONTRAST_DB) return [];
  const limit = low + (high - low) * 0.35;
  const spans: Span[] = [];
  let start: number | null = null;
  for (let i = 0; i <= levels.length; i++) {
    const quiet = i < levels.length && levels[i] < limit;
    if (quiet && start === null) start = i;
    if (!quiet && start !== null) {
      spans.push({ start: from + start / LEVEL_RATE, end: from + i / LEVEL_RATE });
      start = null;
    }
  }
  return spans;
}

// 컷에 쓴 구간만 본다. levels는 원본의 처음부터 잰 소리 크기다
export function quietOf(clip: Clip, levels: number[]): Span[] {
  const from = Math.floor(clip.start * LEVEL_RATE);
  return quietSpans(levels.slice(from, Math.ceil(clip.end * LEVEL_RATE)), from / LEVEL_RATE);
}

// pause초(재생 시간) 넘게 쉰 곳을 빼고 남는 구간. 남는 구간은 모두 클립의 최소 길이를 넘는다
export function keptSpans(clip: Clip, quiet: Span[], pause: number): Span[] {
  const margin = MARGIN_SECONDS * clip.speed;
  const min = MIN_CLIP_SECONDS * clip.speed;
  const kept: Span[] = [];
  let start = clip.start;
  for (const span of quiet) {
    if (span.end - span.start < pause * clip.speed) continue;
    // 클립의 처음과 끝에서 쉬면 여유 없이 지운다
    const cutStart = span.start <= clip.start ? clip.start : span.start + margin;
    const cutEnd = span.end >= clip.end - 1 / LEVEL_RATE ? clip.end : span.end - margin;
    if (cutStart > start) kept.push({ start, end: cutStart });
    start = cutEnd;
  }
  if (start < clip.end) kept.push({ start, end: clip.end });

  const wide = kept.map(({ start: a, end: b }) => {
    const end = Math.min(clip.end, Math.max(b, a + min));
    return { start: Math.max(clip.start, Math.min(a, end - min)), end };
  });
  return wide.reduce<Span[]>((merged, span) => {
    const last = merged[merged.length - 1];
    if (last && span.start <= last.end) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
    return merged;
  }, []);
}

// spans 사이에 남은 구간. 남길 구간을 넣으면 지울 구간이, 지울 구간을 넣으면 남길 구간이 나온다
export function restOf(clip: Clip, spans: Span[]): Span[] {
  const starts = [clip.start, ...spans.map(({ end }) => end)];
  const ends = [...spans.map(({ start }) => start), clip.end];
  return starts.map((start, i) => ({ start, end: ends[i] })).filter(({ start, end }) => end > start);
}

// 클립을 kept 조각으로 바꾼다. 지운 곳에 있던 것은 다음 조각의 처음으로, 다음이 없으면 마지막 조각의 끝으로 옮긴다
export function keepSpans(project: Project, clipId: string, kept: Span[]): Project {
  const index = project.clips.findIndex((c) => c.id === clipId);
  const clip = project.clips[index];
  const pieces: Clip[] = kept.map((span, i) => ({
    ...clip,
    ...span,
    id: i === 0 ? clip.id : newId('c'),
    transition: i === kept.length - 1 ? clip.transition : null,
  }));
  const clips = [...project.clips];
  clips.splice(index, 1, ...pieces);

  const move = <T extends Spot>(spot: T): T => {
    if (spot.clipId !== clipId) return spot;
    const piece = pieces.find((p) => spot.at < p.end) ?? pieces[pieces.length - 1];
    return { ...spot, clipId: piece.id, at: Math.min(Math.max(spot.at, piece.start), piece.end) };
  };

  const mine = project.captions.filter((c) => c.clipId === clipId && c.end > clip.start && c.start < clip.end);
  const isKept = (caption: Caption, piece: Clip) =>
    Math.min(caption.end, piece.end) - Math.max(caption.start, piece.start) >= MIN_CAPTION_PIECE_SECONDS * clip.speed;
  // 여러 조각에 걸친 자막은 조각마다 남긴다
  const captions = mine.flatMap((caption) =>
    pieces
      .filter((piece) => isKept(caption, piece))
      .map((piece, i) => ({
        ...caption,
        id: i === 0 ? caption.id : newId('t'),
        clipId: piece.id,
        start: Math.max(caption.start, piece.start),
        end: Math.min(caption.end, piece.end),
      })),
  );
  for (const caption of mine) {
    if (pieces.some((piece) => isKept(caption, piece))) continue;
    const { clipId: pieceId, at } = move({ clipId, at: caption.start });
    const piece = pieces.find((p) => p.id === pieceId)!;
    const length = caption.end - caption.start;
    const start = Math.max(piece.start, Math.min(at, piece.end - length));
    // 옮긴 자리에 다른 자막이 있으면 그 앞까지만 쓴다
    const others = captions.filter((c) => c.clipId === pieceId && c.end > start);
    const end = Math.min(start + length, piece.end, ...others.map((c) => c.start));
    if (end - start >= MIN_CAPTION_PIECE_SECONDS * clip.speed) captions.push({ ...caption, clipId: pieceId, start, end });
  }

  return {
    ...project,
    clips,
    captions: [...project.captions.filter((c) => c.clipId !== clipId), ...captions],
    overlays: project.overlays.map(move),
    sounds: project.sounds.map((sound) => (sound.clipId === null ? sound : move(sound))),
    cover: project.cover && move(project.cover),
  };
}
