import {
  CAPTION_DEFAULTS,
  clipRanges,
  MIN_CAPTION_SECONDS,
  newId,
  type Caption,
  type CaptionLook,
  type Project,
  type Range,
} from './project';
import type { Span } from './silence';
import { soundRanges } from './sounds';

// 받아쓸 소리. start와 end는 타임라인의 시각, from은 파일의 시각
export type SpeechSource = { file: string; from: number; to: number; start: number; end: number; speed: number };
// 받아쓰기용 WAV 안에서 이 소리가 놓인 자리와 그 안의 조용한 구간
export type Placed = { source: SpeechSource; at: number; length: number; quiet: Span[] };
export type Segment = {
  text: string;
  noSpeechProb?: number;
  // tDtw는 토큰이 소리 나는 시각(10ms)
  tokens?: { text: string; tDtw: number }[];
};
// 타임라인의 시각
type Word = { text: string; start: number; end: number; source: SpeechSource };
export type Line = { text: string; start: number; end: number };

export const LINE_LENGTH = 16;
// 이만큼 쉬면 자막을 끊는다
const PAUSE_SECONDS = 0.4;
// 말이 없는 소리에서 문장을 지어낼 때 0.28 이상, 실제 말은 0.12 이하로 나온다
const NO_SPEECH = 0.2;
// 받아쓰기는 30초씩 끊어 듣는다
const WINDOW_SECONDS = 30;
const MIN_WINDOW_SECONDS = 10;
// 낱말 안의 짧은 틈은 쉬는 곳으로 보지 않는다
const MIN_QUIET_SECONDS = 0.2;
// 말이 쉬었다 시작하면 어절의 시각이 이만큼까지 늦게 나온다
const LATE_SECONDS = 0.5;

// 녹음이 먼저다. 녹음과 영상의 말이 겹치면 녹음을 자막으로 쓴다
export function speechSources(project: Project): SpeechSource[] {
  const voices = soundRanges(project).flatMap(({ id, start, end }) => {
    const { kind, volume, file, from } = project.sounds.find((s) => s.id === id)!;
    return kind === 'voice' && volume > 0 ? [{ file, from, to: from + end - start, start, end, speed: 1 }] : [];
  });
  const clips = clipRanges(project).flatMap(({ start, end }, i) => {
    const clip = project.clips[i];
    const media = project.media.find((m) => m.id === clip.mediaId)!;
    if (media.kind === 'image' || clip.muted || clip.volume === 0) return [];
    return [{ file: media.file, from: clip.start, to: clip.end, start, end, speed: clip.speed }];
  });
  return [...voices, ...clips];
}

// 말 한가운데서 끊기지 않게 쉬는 곳에서 WAV를 나눈다. 끊긴 문장은 받아쓰기가 통째로 빠뜨린다
export function windowsOf(placed: Placed[]): Span[] {
  const last = placed[placed.length - 1];
  const total = last.at + last.length;
  const breaks = placed
    .flatMap(({ at, length, quiet }) => [
      ...quiet.map((span) => ({ at: (span.start + span.end) / 2, pause: span.end - span.start })),
      { at: at + length, pause: PAUSE_SECONDS },
    ])
    .sort((a, b) => a.at - b.at);
  const windows: Span[] = [];
  let start = 0;
  while (total - start > WINDOW_SECONDS) {
    const near = breaks.filter(({ at }) => at >= start + MIN_WINDOW_SECONDS && at <= start + WINDOW_SECONDS);
    const pause = near.findLast((b) => b.pause >= PAUSE_SECONDS) ?? near.sort((a, b) => b.pause - a.pause)[0];
    const end = pause?.at ?? start + WINDOW_SECONDS;
    windows.push({ start, end });
    start = end;
  }
  return [...windows, { start, end: total }];
}

// 소리 나는 시각만 알 수 있어 글자 수로 어절의 길이를 어림한다
const spoken = (text: string) => 0.5 + 0.25 * text.length;

function toWords(segments: Segment[], placed: Placed[]): Word[] {
  const raw: { text: string; at: number }[] = [];
  for (const { tokens = [], text, noSpeechProb = 0 } of segments) {
    // 말이 아닌 소리는 괄호로 적혀 나온다
    if (noSpeechProb > NO_SPEECH || /^\s*[[(*♪]/.test(text)) continue;
    let pending: number | null = null;
    let first = true;
    for (const token of tokens) {
      const at: number = pending ?? token.tDtw / 100;
      // 한 글자가 여러 토큰으로 쪼개지면 앞 토큰은 비어 있다
      pending = token.text === '' ? at : null;
      if (pending !== null) continue;
      if (first || token.text.startsWith(' ')) raw.push({ text: token.text.trim(), at });
      else raw[raw.length - 1].text += token.text;
      first = false;
    }
  }
  const words = raw.filter(({ text }) => text !== '');
  return words.map(({ text, at }, i) => {
    const piece = placed.findLast((p) => p.at <= at) ?? placed[0];
    const quiet = piece.quiet.filter((span) => span.end - span.start >= MIN_QUIET_SECONDS);
    // 쉬었다 하는 말은 조용한 구간이 끝날 때 시작하고, 쉬기 전의 말은 조용해질 때 끝난다
    const before = quiet.findLast((span) => span.start <= at && span.end > at - LATE_SECONDS);
    const start = before && (words[i - 1]?.at ?? -1) < before.end ? before.end : Math.max(at, piece.at);
    const after = quiet.find((span) => span.start > start);
    const next = words[i + 1]?.at ?? Infinity;
    const end = Math.min(start + spoken(text), next, after?.start ?? Infinity, piece.at + piece.length);
    const { source } = piece;
    const toTimeline = (t: number) => Math.min(source.end, source.start + (t - piece.at) / source.speed);
    return { text, start: toTimeline(start), end: toTimeline(Math.max(start, end)), source };
  });
}

const lengthOf = (words: Word[]) => words.reduce((sum, { text }) => sum + text.length + 1, -1);

// 한 호흡의 말을 비슷한 길이의 줄로 나눈다
function splitPhrase(words: Word[]): Word[][] {
  const total = lengthOf(words);
  const target = total / Math.ceil(total / LINE_LENGTH);
  const lines: Word[][] = [];
  let line: Word[] = [];
  for (const word of words) {
    const length = lengthOf(line);
    const full = length + 1 + word.text.length > LINE_LENGTH;
    const comma = length >= LINE_LENGTH / 2 && line[line.length - 1].text.endsWith(',');
    if (line.length > 0 && (full || comma || length >= target)) {
      // "못", "할"처럼 뒷말에 붙는 한 글자 낱말은 다음 줄로 넘긴다
      const carried = line.length > 1 && line[line.length - 1].text.length === 1 ? line.splice(-1) : [];
      lines.push(line);
      line = carried;
    }
    line.push(word);
  }
  return [...lines, line];
}

export function toLines(segments: Segment[], placed: Placed[]): (Line & { source: SpeechSource })[] {
  const words = toWords(segments, placed);
  const phrases: Word[][] = [];
  for (const word of words) {
    const phrase = phrases[phrases.length - 1];
    const last = phrase?.[phrase.length - 1];
    const goesOn =
      last && last.source === word.source && !/[.?!…]$/.test(last.text) && word.start - last.end < PAUSE_SECONDS;
    if (goesOn) phrase.push(word);
    else phrases.push([word]);
  }
  return phrases.flatMap(splitPhrase).map((line) => ({
    text: line
      .map(({ text }) => text)
      .join(' ')
      .replace(/[.,]+$/, ''),
    start: line[0].start,
    end: line[line.length - 1].end,
    source: line[0].source,
  }));
}

// 먼저 넣은 줄과 겹치지 않는 자리에 넣는다
function arrange(lines: Line[]): Line[] {
  const taken: Line[] = [];
  for (const line of lines) {
    let { start, end } = line;
    for (const other of taken) {
      if (other.end <= start || other.start >= end) continue;
      if (other.start <= start) start = other.end;
      else end = other.start;
    }
    if (line.text !== '' && end > start) taken.push({ ...line, start, end });
  }
  taken.sort((a, b) => a.start - b.start);
  return taken.map((line, i) => {
    const next = taken[i + 1]?.start ?? Infinity;
    // 다음 자막까지 잠깐 비면 깜빡이지 않게 잇는다
    const end = next - line.end < PAUSE_SECONDS ? next : line.end;
    return { ...line, end: Math.min(next, Math.max(end, line.start + MIN_CAPTION_SECONDS)) };
  });
}

// 지금 있는 자막을 모두 새 자막으로 바꾼다
export function placeLines(project: Project, lines: Line[]): Project {
  const last = project.captions[project.captions.length - 1];
  const look: CaptionLook = last
    ? { style: last.style, position: last.position, size: last.size, font: last.font, color: last.color }
    : CAPTION_DEFAULTS;
  const ranges = clipRanges(project);
  const captions = arrange(lines).flatMap((line) => {
    const parts = ranges
      .map((range, i) => ({ range, clip: project.clips[i], ...overlap(range, line) }))
      .filter(({ start, end }) => end > start);
    // 자막은 클립에 묶이므로 클립 경계에서 나눈다. 짧게 걸친 쪽은 뺀다
    const long = parts.filter(({ start, end }) => end - start >= MIN_CAPTION_SECONDS);
    const longest = parts.sort((a, b) => b.end - b.start - (a.end - a.start)).slice(0, 1);
    return (long.length > 0 ? long : longest).map(({ range, clip, start, end }): Caption => ({
      id: newId('t'),
      clipId: clip.id,
      start: clip.start + (start - range.start) * clip.speed,
      end: clip.start + (end - range.start) * clip.speed,
      text: line.text,
      ...look,
    }));
  });
  return { ...project, captions };
}

const overlap = (range: Range, line: Line) => ({
  start: Math.max(range.start, line.start),
  end: Math.min(range.end, line.end),
});
