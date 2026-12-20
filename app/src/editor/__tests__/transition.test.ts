import { createProject, totalDuration, updateClip, type Media } from '../project';
import { blendAt, cutsOf, TRANSITIONS } from '../transition';

const media = (id: string, duration: number): Media => ({
  id,
  kind: 'video',
  file: `${id}.mp4`,
  duration,
  thumbs: [],
  thumbEvery: 1,
});
const base = createProject('r', [media('a', 4), media('b', 0.6), media('c', 3)], null);
const [a, b] = base.clips.map((clip) => clip.id);

test('전환이 없는 사이는 길이가 0이다', () => {
  expect(cutsOf(base).map(({ at, seconds }) => [at, seconds])).toEqual([
    [4, 0],
    [4.6, 0],
  ]);
});

test('전환은 짧은 클립보다 길어지지 않고 전체 길이를 바꾸지 않는다', () => {
  const project = updateClip(base, a, { transition: { kind: 'slide', seconds: 1 } });
  expect(cutsOf(project)[0]).toEqual({ at: 4, seconds: 0.6, kind: 'slide' });
  expect(totalDuration(project)).toBe(totalDuration(base));
});

test('이어진 전환은 서로 겹치지 않는다', () => {
  const fade = { transition: { kind: 'dissolve' as const, seconds: 1 } };
  const [first, second] = cutsOf(updateClip(updateClip(base, a, fade), b, fade));
  expect(first.at + first.seconds / 2).toBeLessThanOrEqual(second.at - second.seconds / 2 + 1e-9);
});

test.each(TRANSITIONS.map(({ key }) => key))('%s는 앞 클립에서 시작해 뒤 클립으로 끝난다', (kind) => {
  expect(blendAt(kind, 0).from).toEqual({ alpha: 1, x: expect.closeTo(0), scale: 1 });
  expect(blendAt(kind, 1).to).toEqual({ alpha: 1, x: 0, scale: 1 });
  const { to } = blendAt(kind, 0);
  expect(to.alpha === 0 || to.x === 1).toBe(true);
});
