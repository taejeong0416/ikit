import type { Mood } from '../../data/dialogs';
import { ask, happy, idle, LOOP, poseFrom, poseOf, REST, sleep, think, type Pose } from '../assistantMotion';

const MOVES = { happy, ask, think, idle, sleep };
const MOODS: Mood[] = ['smile', 'write', 'think', 'idea', 'happy', 'worry', 'sleep'];
const FRAME = 1 / 60;
const frames = (seconds: number) => Array.from({ length: Math.ceil(seconds / FRAME) }, (_, i) => i * FRAME);

const MOST: Pose = { y: 62, s: 0.13, lean: 0.17, yaw: 0.34, nod: 0.16, eye: 1 };
const KEYS = Object.keys(MOST) as (keyof Pose)[];

const expectSame = (a: Pose, b: Pose, digits = 2) => KEYS.forEach((key) => expect(a[key]).toBeCloseTo(b[key], digits));
const expectInRange = (pose: Pose) => {
  for (const key of KEYS) expect(Math.abs(pose[key])).toBeLessThanOrEqual(MOST[key] + 1e-9);
  expect(pose.y).toBeGreaterThanOrEqual(0);
  expect(pose.eye).toBeGreaterThanOrEqual(0);
};

test.each(Object.keys(MOVES) as (keyof typeof MOVES)[])('%s 동작은 끝 자세가 시작 자세로 이어진다', (name) => {
  expectSame(MOVES[name](LOOP[name] - 1e-6), MOVES[name](0), 4);
});

test('어떤 표정이든 자세가 정한 크기를 넘지 않는다', () => {
  for (const mood of MOODS) {
    for (const asking of [false, true]) frames(20).forEach((t) => expectInRange(poseOf(mood, asking, t)));
  }
});

test('신난 표정은 두 번 폴짝거린 뒤 다시 뛰지 않는다', () => {
  const heights = frames(20).map((t) => poseOf('happy', false, t).y);
  const jumps = heights.filter((y, i) => y > 0 && heights[i - 1] === 0);
  expect(jumps).toHaveLength(2);
  expect(Math.max(...heights.slice(Math.ceil(LOOP.happy / FRAME)))).toBe(0);
});

test('웃는 눈과 감은 눈은 깜빡이지 않고 가만히 있을 때는 깜빡인다', () => {
  const least = (mood: Mood) => Math.min(...frames(12).map((t) => poseOf(mood, false, t).eye));
  expect(least('happy')).toBe(1);
  expect(least('sleep')).toBe(1);
  expect(least('smile')).toBeLessThan(0.1);
});

test('쉴 때는 숨만 쉰다', () => {
  for (const t of frames(12)) expect({ ...poseOf('sleep', true, t), s: 0 }).toEqual(REST);
});

test('물어볼 때는 몸을 기울이고 얼굴도 그쪽으로 돌린다', () => {
  const { lean, yaw } = poseOf('smile', true, 2);
  expect(lean).toBeCloseTo(0.17);
  expect(yaw).toBeCloseTo(0.3);
  expect(poseOf('smile', false, 2).lean).toBe(0);
});

test('동작이 바뀌면 멈춘 자세에서 이어서 움직인다', () => {
  const leaning = ask(2);
  expectSame(poseFrom(leaning, 'think', false, 0), leaning, 6);
  expectSame(poseFrom(leaning, 'think', false, 0.3), think(0.3), 6);
});
