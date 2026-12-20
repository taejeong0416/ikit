import { spotAt } from './overlays';
import { newId, spotTime, totalDuration, type Edge, type Project, type Range, type Spot } from './project';

export type SoundKind = 'music' | 'effect' | 'voice';
// 음악은 릴스의 시각(초)에, 효과음과 녹음은 장면에 묶인다
type SoundSpot = Spot | { clipId: null; at: number };
export type Source = {
  name: string;
  // 릴스 폴더 안의 파일 이름
  file: string;
  // 파일 전체의 길이(초)
  length: number;
  // 1초를 WAVE_RATE로 나눈 구간마다 가장 큰 소리(0-100)
  wave: number[];
};
// 파일의 from(초)부터 duration(초) 동안 낸다. 릴스가 먼저 끝나면 거기까지만 나온다
export type Sound = Source &
  SoundSpot & {
    id: string;
    kind: SoundKind;
    from: number;
    duration: number;
    volume: number;
    fadeIn: number;
    fadeOut: number;
  };

export const WAVE_RATE = 10;
export const MIN_SOUND_SECONDS = 0.1;
export const MAX_FADE_SECONDS = 5;

export const SOUND_NAME: Record<SoundKind, string> = { music: '음악', effect: '효과음', voice: '녹음' };

// 음악은 목소리를 덮지 않게 작게 시작한다
const DEFAULTS: Record<SoundKind, Pick<Sound, 'volume' | 'fadeIn' | 'fadeOut'>> = {
  music: { volume: 0.5, fadeIn: 0, fadeOut: 1 },
  effect: { volume: 1, fadeIn: 0, fadeOut: 0 },
  voice: { volume: 1, fadeIn: 0, fadeOut: 0 },
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const startOf = (project: Project, sound: Sound) => (sound.clipId === null ? sound.at : spotTime(project, sound));

const spotFor = (project: Project, kind: SoundKind, time: number): SoundSpot =>
  kind === 'music' ? { clipId: null, at: time } : spotAt(project, time);

// 타임라인에 보이는 소리 구간. 릴스가 끝난 뒤에 시작하는 소리는 빠진다
export function soundRanges(project: Project): Range[] {
  const total = totalDuration(project);
  return project.sounds.flatMap((sound) => {
    const start = startOf(project, sound);
    const end = Math.min(start + sound.duration, total);
    return end - start >= MIN_SOUND_SECONDS / 2 ? [{ id: sound.id, start, end }] : [];
  });
}

export const soundRange = (project: Project, id: string) => soundRanges(project).find((range) => range.id === id);

const latestStart = (project: Project) => totalDuration(project) - MIN_SOUND_SECONDS;

export function addSound(
  project: Project,
  time: number,
  kind: SoundKind,
  source: Source,
): { project: Project; id: string } {
  const sound: Sound = {
    ...source,
    ...DEFAULTS[kind],
    ...spotFor(project, kind, clamp(time, 0, latestStart(project))),
    id: newId('s'),
    kind,
    from: 0,
    duration: source.length,
  };
  return { project: { ...project, sounds: [...project.sounds, sound] }, id: sound.id };
}

export function updateSound(
  project: Project,
  id: string,
  patch: Partial<Pick<Sound, 'volume' | 'fadeIn' | 'fadeOut'>>,
): Project {
  return { ...project, sounds: project.sounds.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
}

const replace = (project: Project, id: string, next: Sound[]): Project => ({
  ...project,
  sounds: project.sounds.flatMap((s) => (s.id === id ? next : [s])),
});

export function moveSound(project: Project, id: string, delta: number): Project {
  const sound = project.sounds.find((s) => s.id === id);
  if (!sound) return project;
  const start = clamp(startOf(project, sound) + delta, 0, latestStart(project));
  return replace(project, id, [{ ...sound, ...spotFor(project, sound.kind, start) }]);
}

export function trimSound(project: Project, id: string, edge: Edge, delta: number): Project {
  const sound = project.sounds.find((s) => s.id === id);
  const range = soundRange(project, id);
  if (!sound || !range) return project;
  const { start, end } = range;
  if (edge === 'end') {
    const longest = Math.min(totalDuration(project), start + sound.length - sound.from);
    return replace(project, id, [
      { ...sound, duration: clamp(end + delta, Math.min(start + MIN_SOUND_SECONDS, longest), longest) - start },
    ]);
  }
  const earliest = Math.max(0, start - sound.from);
  const moved = clamp(start + delta, earliest, Math.max(earliest, end - MIN_SOUND_SECONDS)) - start;
  return replace(project, id, [
    {
      ...sound,
      ...spotFor(project, sound.kind, start + moved),
      from: sound.from + moved,
      duration: sound.duration - moved,
    },
  ]);
}

export function canSplitSound(project: Project, id: string, time: number): boolean {
  const range = soundRange(project, id);
  return range !== undefined && time - range.start >= MIN_SOUND_SECONDS && range.end - time >= MIN_SOUND_SECONDS;
}

// 나눈 뒤쪽 소리를 고르게 그 id를 돌려준다
export function splitSound(project: Project, id: string, time: number): { project: Project; id: string } {
  const sound = project.sounds.find((s) => s.id === id)!;
  const cut = time - soundRange(project, id)!.start;
  const right: Sound = {
    ...sound,
    ...spotFor(project, sound.kind, time),
    id: newId('s'),
    from: sound.from + cut,
    duration: sound.duration - cut,
    fadeIn: 0,
  };
  return { project: replace(project, id, [{ ...sound, duration: cut, fadeOut: 0 }, right]), id: right.id };
}

// 바로 뒤에 붙인다. 뒤에 자리가 없으면 같은 자리에 겹쳐 둔다
export function duplicateSound(project: Project, id: string): { project: Project; id: string } {
  const sound = project.sounds.find((s) => s.id === id)!;
  const { start, end } = soundRange(project, id)!;
  const at = end <= latestStart(project) ? end : start;
  const copy: Sound = { ...sound, ...spotFor(project, sound.kind, at), id: newId('s') };
  return { project: { ...project, sounds: [...project.sounds, copy] }, id: copy.id };
}

export const deleteSound = (project: Project, id: string): Project => ({
  ...project,
  sounds: project.sounds.filter((s) => s.id !== id),
});
