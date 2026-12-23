import type { Mood } from '../data/dialogs';

// y 높이, s 눌림, lean 기울기, yaw 좌우 돌기, nod 위아래 돌기, eye 눈 뜬 정도
export type Pose = { y: number; s: number; lean: number; yaw: number; nod: number; eye: number };

export const REST: Pose = { y: 0, s: 0, lean: 0, yaw: 0, nod: 0, eye: 1 };

// 한 번 움직이는 시간(초)
export const LOOP = { happy: 2.6, ask: 4, think: 5, idle: 6, sleep: 6 } as const;
// 다음 동작의 자세로 옮겨 가는 시간(초)
const BLEND = 0.3;
// 전용 동작이 없는 표정에 쓰는 동작의 크기
const SMALL = 0.5;

const ease = (at: number) => {
  'worklet';
  const x = Math.min(1, Math.max(0, at));
  return x * x * (3 - 2 * x);
};
const pulse = (t: number, at: number, len: number) => {
  'worklet';
  const x = (t - at) / len;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x);
};
const hold = (t: number, from: number, to: number, len: number) => {
  'worklet';
  return ease((t - from) / len) * (1 - ease((t - to) / len));
};
const blink = (t: number, ...at: number[]) => {
  'worklet';
  return 1 - Math.max(...at.map((x) => pulse(t, x, 0.2)));
};

export function happy(time: number): Pose {
  'worklet';
  const t = time % LOOP.happy;
  const first = pulse(t, 0.22, 0.42);
  const second = pulse(t, 0.78, 0.36);
  const y = first * 62 + second * 40;
  const s =
    -pulse(t, 0, 0.26) * 0.13 +
    pulse(t, 0.22, 0.24) * 0.07 -
    pulse(t, 0.62, 0.2) * 0.13 +
    pulse(t, 0.78, 0.2) * 0.05 -
    pulse(t, 1.12, 0.24) * 0.1 +
    pulse(t, 1.34, 0.3) * 0.03;
  return { y, s, lean: (first - second) * 0.07, yaw: (first - second) * 0.28, nod: (-y / 62) * 0.16, eye: 1 };
}

export function ask(time: number): Pose {
  'worklet';
  const t = time % LOOP.ask;
  const k = hold(t, 0.3, 2.7, 0.5);
  const s = Math.sin(t * Math.PI) * 0.008 - pulse(t, 0.2, 0.4) * 0.025;
  return { y: 0, s, lean: k * 0.17, yaw: k * 0.3, nod: -k * 0.1, eye: blink(t, 1.5, 3.5) };
}

export function think(time: number): Pose {
  'worklet';
  const t = time % LOOP.think;
  const k = hold(t, 0.2, 2.2, 0.6) - hold(t, 2.6, 4.4, 0.6);
  return { y: 0, s: Math.sin(t * Math.PI * 0.8) * 0.01, lean: k * 0.05, yaw: k * 0.34, nod: -0.12, eye: blink(t, 2.4) };
}

export function idle(time: number): Pose {
  'worklet';
  const t = time % LOOP.idle;
  const s = Math.sin((t * Math.PI * 2) / 3) * 0.014;
  return { y: 0, s, lean: 0, yaw: hold(t, 3, 4.4, 0.5) * 0.18, nod: 0, eye: blink(t, 1.4, 1.75, 4.9) };
}

export function sleep(time: number): Pose {
  'worklet';
  return { ...REST, s: Math.sin((time * Math.PI * 2) / LOOP.sleep) * 0.014 };
}

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  'worklet';
  const mix = (from: number, to: number) => from + (to - from) * k;
  return {
    y: mix(a.y, b.y),
    s: mix(a.s, b.s),
    lean: mix(a.lean, b.lean),
    yaw: mix(a.yaw, b.yaw),
    nod: mix(a.nod, b.nod),
    eye: mix(a.eye, b.eye),
  };
}

const small = (pose: Pose): Pose => {
  'worklet';
  return { ...mixPose(REST, pose, SMALL), eye: pose.eye };
};

// 표정이 바뀌고 t초가 지났을 때의 자세. asking은 비서가 물어보고 답을 기다리는 때다
export function poseOf(mood: Mood, asking: boolean, t: number): Pose {
  'worklet';
  if (mood === 'sleep') return sleep(t);
  if (mood === 'happy') {
    // 웃는 눈 그림이라 깜빡이지 않는다
    return t < LOOP.happy ? happy(t) : { ...idle(t - LOOP.happy), eye: 1 };
  }
  if (asking) return ask(t);
  if (mood === 'think') return think(t);
  if (mood === 'idea') return t < LOOP.happy ? small(happy(t)) : idle(t - LOOP.happy);
  if (mood === 'write') return small(think(t));
  if (mood === 'worry') return small(ask(t));
  return idle(t);
}

// 앞 동작이 멈춘 자세(from)에서 이어서 움직인다
export function poseFrom(from: Pose, mood: Mood, asking: boolean, t: number): Pose {
  'worklet';
  return mixPose(from, poseOf(mood, asking, t), ease(t / BLEND));
}
