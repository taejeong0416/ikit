import { createProject, deleteClip, moveClip, splitClip, mergeClip, trimClip, updateClip, type Media } from '../project';
import {
  addSound,
  canSplitSound,
  deleteSound,
  duplicateSound,
  moveSound,
  soundRange,
  soundRanges,
  splitSound,
  trimSound,
  updateSound,
  type SoundKind,
} from '../sounds';

const media = (id: string, duration: number): Media => ({
  id,
  kind: 'video',
  file: `${id}.mp4`,
  duration,
  thumbs: [],
  thumbEvery: 1,
});
// 4초, 6초 영상
const base = createProject('r', [media('a', 4), media('b', 6)], null);
const [a, b] = base.clips.map((c) => c.id);
const source = (length: number) => ({ name: '소리', file: 's.m4a', length, wave: [] });
const withSound = (time: number, kind: SoundKind, length: number) => addSound(base, time, kind, source(length));
const spanOf = (project: typeof base, id: string) => {
  const range = soundRange(project, id);
  return range && [range.start, range.end];
};
const soundOf = (project: typeof base, id: string) => project.sounds.find((s) => s.id === id)!;

test('릴스보다 긴 음악은 릴스 끝까지만 나오고, 릴스가 길어지면 이어서 나온다', () => {
  const { project, id } = withSound(2, 'music', 60);
  expect(spanOf(project, id)).toEqual([2, 10]);
  expect(spanOf(updateClip(project, a, { speed: 0.5 }), id)).toEqual([2, 14]);
});

test('음악은 클립을 바꿔도 같은 시각에 남고, 효과음은 장면을 따라간다', () => {
  const music = withSound(5, 'music', 2);
  expect(spanOf(moveClip(music.project, a, 1), music.id)).toEqual([5, 7]);
  const effect = withSound(5, 'effect', 1);
  expect(spanOf(moveClip(effect.project, a, 1), effect.id)).toEqual([1, 2]);
  expect(spanOf(trimClip(effect.project, a, 'end', -1), effect.id)).toEqual([4, 5]);
});

test('클립을 나누고 합쳐도 효과음은 같은 장면에 남고, 클립을 지우면 함께 지워진다', () => {
  const { project, id } = withSound(7, 'voice', 1);
  const split = splitClip(project, 6);
  expect(soundOf(split, id).clipId).toBe(split.clips[2].id);
  expect(spanOf(split, id)).toEqual([7, 8]);
  const merged = mergeClip(split, 6)!.project;
  expect(soundOf(merged, id).clipId).toBe(b);
  expect(deleteClip(project, b).sounds).toEqual([]);
  const music = withSound(1, 'music', 2);
  expect(deleteClip(music.project, a).sounds).toHaveLength(1);
});

test('릴스가 짧아져 시작 자리가 없어진 음악은 보이지 않는다', () => {
  const { project, id } = withSound(8, 'music', 2);
  expect(soundRanges(deleteClip(project, b))).toEqual([]);
  expect(spanOf(project, id)).toEqual([8, 10]);
});

test('끌어 옮기면 릴스 안에 머문다', () => {
  const { project, id } = withSound(2, 'effect', 3);
  expect(spanOf(moveSound(project, id, 4), id)).toEqual([6, 9]);
  expect(soundOf(moveSound(project, id, 4), id).clipId).toBe(b);
  expect(spanOf(moveSound(project, id, -9), id)).toEqual([0, 3]);
  expect(spanOf(moveSound(project, id, 99), id)).toEqual([expect.closeTo(9.9), 10]);
});

test('앞을 자르면 파일의 그만큼 뒤부터 나오고, 파일의 처음보다 앞으로 늘어나지 않는다', () => {
  const { project, id } = withSound(2, 'music', 5);
  const cut = trimSound(project, id, 'start', 1.5);
  expect(spanOf(cut, id)).toEqual([3.5, 7]);
  expect(soundOf(cut, id).from).toBe(1.5);
  const back = trimSound(cut, id, 'start', -9);
  expect(spanOf(back, id)).toEqual([2, 7]);
  expect(soundOf(back, id).from).toBe(0);
});

test('뒤는 파일의 끝과 릴스의 끝까지만 늘어난다', () => {
  const { project, id } = withSound(2, 'music', 5);
  const cut = trimSound(project, id, 'end', -2);
  expect(spanOf(cut, id)).toEqual([2, 5]);
  expect(spanOf(trimSound(cut, id, 'end', 99), id)).toEqual([2, 7]);
  const long = withSound(2, 'music', 60);
  expect(spanOf(trimSound(long.project, long.id, 'end', -3), long.id)).toEqual([2, 7]);
});

test('나눈 두 소리는 파일의 같은 자리에서 이어지고, 바깥쪽 끝만 서서히 변한다', () => {
  const { project, id } = withSound(2, 'music', 5);
  const faded = updateSound(project, id, { fadeIn: 1, fadeOut: 2 });
  expect(canSplitSound(faded, id, 2)).toBe(false);
  expect(canSplitSound(faded, id, 4)).toBe(true);
  const split = splitSound(faded, id, 4);
  const [left, right] = split.project.sounds;
  expect([spanOf(split.project, left.id), spanOf(split.project, right.id)]).toEqual([[2, 4], [4, 7]]);
  expect(right).toMatchObject({ id: split.id, from: 2, duration: 3, fadeIn: 0, fadeOut: 2 });
  expect(left).toMatchObject({ from: 0, duration: 2, fadeIn: 1, fadeOut: 0 });
});

test('복제는 바로 뒤에 붙고, 자리가 없으면 겹쳐 둔다', () => {
  const { project, id } = withSound(2, 'music', 5);
  const copied = duplicateSound(project, id);
  expect(spanOf(copied.project, copied.id)).toEqual([7, 10]);
  expect(deleteSound(copied.project, id).sounds.map((s) => s.id)).toEqual([copied.id]);
  const full = withSound(0, 'music', 60);
  const again = duplicateSound(full.project, full.id);
  expect(spanOf(again.project, again.id)).toEqual([0, 10]);
});
