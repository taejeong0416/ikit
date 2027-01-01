export type OverlayLoop =
  | 'none'
  | 'float'
  | 'bounce'
  | 'spin'
  | 'zoom'
  | 'wiggle'
  | 'heartbeat'
  | 'slide'
  | 'jelly'
  | 'twist';

// 요소의 크기를 1로 본 이동, 가로세로 배율, 도는 각도, 세로축으로 돌아선 각도(도)
export type Pose = { dx: number; dy: number; sx: number; sy: number; rotation: number; turn: number };
type Key = Partial<Pose> & { at: number };

const STILL: Pose = { dx: 0, dy: 0, sx: 1, sy: 1, rotation: 0, turn: 0 };

// seconds마다 되풀이한다. 처음과 끝의 모양이 같아 이어 보인다
export const LOOPS: { value: OverlayLoop; label: string; seconds: number; steady?: boolean; keys: Key[] }[] = [
  { value: 'none', label: '없음', seconds: 1, keys: [{ at: 0 }, { at: 1 }] },
  { value: 'float', label: '둥실', seconds: 2.4, keys: [{ at: 0 }, { at: 0.5, dy: -0.12 }, { at: 1 }] },
  {
    value: 'bounce',
    label: '통통',
    seconds: 0.9,
    keys: [
      { at: 0, sx: 1.08, sy: 0.9 },
      { at: 0.12 },
      { at: 0.5, dy: -0.24, sx: 0.97, sy: 1.03 },
      { at: 0.88 },
      { at: 1, sx: 1.08, sy: 0.9 },
    ],
  },
  { value: 'spin', label: '빙글', seconds: 4, steady: true, keys: [{ at: 0 }, { at: 1, rotation: 360 }] },
  { value: 'zoom', label: '커졌다 작게', seconds: 1.8, keys: [{ at: 0 }, { at: 0.5, sx: 1.2, sy: 1.2 }, { at: 1 }] },
  {
    value: 'wiggle',
    label: '갸웃',
    seconds: 0.9,
    keys: [{ at: 0, rotation: -9 }, { at: 0.5, rotation: 9 }, { at: 1, rotation: -9 }],
  },
  {
    value: 'heartbeat',
    label: '두근',
    seconds: 1.3,
    keys: [
      { at: 0 },
      { at: 0.12, sx: 1.18, sy: 1.18 },
      { at: 0.22, sx: 1.02, sy: 1.02 },
      { at: 0.3, sx: 1.12, sy: 1.12 },
      { at: 0.4 },
      { at: 1 },
    ],
  },
  {
    value: 'slide',
    label: '좌우로',
    seconds: 2,
    keys: [{ at: 0, dx: -0.16 }, { at: 0.5, dx: 0.16 }, { at: 1, dx: -0.16 }],
  },
  {
    value: 'jelly',
    label: '말랑',
    seconds: 1.6,
    keys: [
      { at: 0 },
      { at: 0.1, sx: 1.18, sy: 0.84 },
      { at: 0.22, sx: 0.88, sy: 1.14 },
      { at: 0.34, sx: 1.08, sy: 0.94 },
      { at: 0.46, sx: 0.97, sy: 1.03 },
      { at: 0.6 },
      { at: 1 },
    ],
  },
  {
    value: 'twist',
    label: '옆으로 돌기',
    seconds: 2.4,
    keys: [{ at: 0, turn: -50 }, { at: 0.5, turn: 50 }, { at: 1, turn: -50 }],
  },
];

// time은 나타난 뒤 지난 시간(초)
export function poseAt(loop: OverlayLoop, time: number): Pose {
  'worklet';
  const found = LOOPS.find(({ value }) => value === loop);
  if (!found || loop === 'none') return STILL;
  const { keys, seconds, steady } = found;
  const part = (Math.max(0, time) % seconds) / seconds;
  let i = 0;
  while (i < keys.length - 2 && part >= keys[i + 1].at) i++;
  const from = { ...STILL, ...keys[i] };
  const to = { ...STILL, ...keys[i + 1] };
  const p = (part - from.at) / (to.at - from.at);
  const eased = steady ? p : p * p * (3 - 2 * p);
  const mix = (a: number, b: number) => a + (b - a) * eased;
  return {
    dx: mix(from.dx, to.dx),
    dy: mix(from.dy, to.dy),
    sx: mix(from.sx, to.sx),
    sy: mix(from.sy, to.sy),
    rotation: mix(from.rotation, to.rotation),
    turn: mix(from.turn, to.turn),
  };
}
