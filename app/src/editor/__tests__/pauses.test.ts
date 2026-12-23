import { chosenOf, cutPauses, isSpoken, pauseKey, savedOf, type Pause } from '../pauses';
import { addCaption, createProject, totalDuration, updateClip, type Media } from '../project';

const media = (id: string, kind: Media['kind'] = 'video'): Media => ({
  id,
  kind,
  file: id,
  duration: 10,
  thumbs: [],
  thumbEvery: 1,
});
const project = createProject('r', [media('a'), media('b')], null);
const [a, b] = project.clips;
const pauses: Pause[] = [
  { clip: a, cuts: [{ start: 2, end: 3 }, { start: 5, end: 7 }] },
  { clip: b, cuts: [{ start: 0, end: 1 }] },
];

test('처음에는 찾은 곳을 모두 지운다', () => {
  expect(savedOf(chosenOf(pauses, []))).toEqual({ count: 3, seconds: 4 });
  const next = cutPauses(project, chosenOf(pauses, []));
  expect(next.clips.map(({ start, end }) => [start, end])).toEqual([[0, 2], [3, 5], [7, 10], [1, 10]]);
});

test('뺀 곳은 남기고 고른 곳만 지운다', () => {
  const chosen = chosenOf(pauses, [pauseKey(a, pauses[0].cuts[0]), pauseKey(b, pauses[1].cuts[0])]);
  expect(savedOf(chosen)).toEqual({ count: 1, seconds: 2 });
  const next = cutPauses(project, chosen);
  expect(next.clips.map(({ start, end }) => [start, end])).toEqual([[0, 5], [7, 10], [0, 10]]);
  expect(totalDuration(next)).toBeCloseTo(18);
});

test('모두 빼면 릴스가 그대로다', () => {
  const all = pauses.flatMap(({ clip, cuts }) => cuts.map((cut) => pauseKey(clip, cut)));
  expect(chosenOf(pauses, all)).toEqual([]);
  expect(cutPauses(project, [])).toBe(project);
});

test('빠르게 재생하는 컷은 줄어드는 시간도 짧다', () => {
  expect(savedOf([{ clip: { ...a, speed: 2 }, cuts: [{ start: 2, end: 4 }] }]).seconds).toBe(1);
});

test('컷을 지운 뒤에도 뺀 곳을 기억한다', () => {
  const kept = pauses[0].cuts[1];
  const next = cutPauses(project, chosenOf([pauses[0]], [pauseKey(a, kept)]));
  const piece = next.clips.find(({ start, end }) => start <= kept.start && kept.end <= end)!;
  expect(pauseKey(piece, kept)).toBe(pauseKey(a, kept));
});

test('자막이 없어도 소리가 있는 영상이면 찾고 사진과 소리 끈 영상은 뺀다', () => {
  expect(isSpoken(project, a)).toBe(true);
  expect(isSpoken(addCaption(project, 0, '자막').project, a)).toBe(true);
  expect(isSpoken(project, updateClip(project, a.id, { muted: true }).clips[0])).toBe(false);
  const photo = createProject('p', [media('c', 'image')], null);
  expect(isSpoken(photo, photo.clips[0])).toBe(false);
});
