import { LOOPS, poseAt } from '../loops';
import {
  addOverlay,
  anchorRange,
  deleteOverlay,
  duplicateOverlay,
  editContent,
  motionAt,
  moveAnchor,
  raiseOverlay,
  TEXT_DEFAULTS,
  trimAnchor,
} from '../overlays';
import { createProject, deleteClip, placeClip, type Media } from '../project';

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
const text = { kind: 'text', text: '제목', ...TEXT_DEFAULTS } as const;

const { project, id } = addOverlay(base, 3, text);
const overlay = project.overlays[0];
const spanOf = (item: typeof overlay) => {
  const { start, end } = anchorRange(project, item);
  return [start, end];
};

test('새 요소는 재생선에서 3초 동안 보이고, 끝에서는 영상 끝까지만 보인다', () => {
  expect(spanOf(overlay)).toEqual([3, 6]);
  expect(spanOf(addOverlay(base, 9, text).project.overlays[0])).toEqual([9, 10]);
  expect(spanOf(addOverlay(base, 10, text).project.overlays[0])[1]).toBe(10);
});

test('끌어 옮기면 길이를 지키고, 옮긴 자리의 장면에 묶인다', () => {
  const moved = moveAnchor(project, overlay, 2);
  expect(spanOf(moved)).toEqual([5, 8]);
  expect(moved.clipId).toBe(base.clips[1].id);
  expect(spanOf(moveAnchor(project, overlay, 99))).toEqual([7, 10]);
  expect(spanOf(moveAnchor(project, overlay, -99))).toEqual([0, 3]);
});

test('손잡이로 앞뒤를 줄이고 늘린다', () => {
  expect(spanOf(trimAnchor(project, overlay, 'start', -1))).toEqual([2, 6]);
  expect(spanOf(trimAnchor(project, overlay, 'end', 99))).toEqual([3, 10]);
  const [start, end] = spanOf(trimAnchor(project, overlay, 'end', -99));
  expect([start, end - start]).toEqual([3, expect.closeTo(0.3)]);
});

test('내용을 고치고, 복제하고, 맨 위로 올리고, 지운다', () => {
  expect(editContent(project, id, { color: '#111111' }).overlays[0].content).toEqual({ ...text, color: '#111111' });
  const copied = duplicateOverlay(project, id);
  expect(copied.project.overlays.map((o) => o.id)).toEqual([id, copied.id]);
  expect(raiseOverlay(copied.project, id).overlays.map((o) => o.id)).toEqual([copied.id, id]);
  expect(deleteOverlay(copied.project, id).overlays.map((o) => o.id)).toEqual([copied.id]);
});

test('나타날 때 흐리게 시작하고, 가운데에서는 그대로이고, 사라질 때 다시 흐려진다', () => {
  const plain = { alpha: 1, scale: 1, dy: 0 };
  expect(motionAt('none', 0, 3)).toEqual(plain);
  expect(motionAt('fade', 0, 3).alpha).toBe(0);
  expect(motionAt('fade', 1.5, 1.5)).toEqual(plain);
  expect(motionAt('fade', 2.9, 0.1).alpha).toBeLessThan(1);
  expect(motionAt('rise', 0, 3).dy).toBeGreaterThan(0);
  expect(motionAt('pop', 0, 3).scale).toBeLessThan(1);
});

test('움직임은 한 바퀴를 돌면 처음 모양으로 이어진다', () => {
  expect(LOOPS).toHaveLength(10);
  for (const { value, seconds } of LOOPS) {
    const [first, last] = [poseAt(value, 0), poseAt(value, seconds - 1e-6)];
    for (const key of ['dx', 'dy', 'sx', 'sy', 'turn'] as const) expect(last[key]).toBeCloseTo(first[key], 3);
    expect(Math.abs(last.rotation - first.rotation) % 360).toBeCloseTo(value === 'spin' ? 360 : 0, 2);
    expect(poseAt(value, seconds * 2.3)).toEqual(
      Object.fromEntries(Object.entries(poseAt(value, seconds * 0.3)).map(([k, v]) => [k, expect.closeTo(v, 5)])),
    );
  }
});

test('고른 움직임만 요소를 움직인다', () => {
  expect(poseAt('none', 0.7)).toEqual({ dx: 0, dy: 0, sx: 1, sy: 1, rotation: 0, turn: 0 });
  expect(poseAt('float', 1.2).dy).toBeCloseTo(-0.12);
  expect(poseAt('spin', 1).rotation).toBeCloseTo(90);
  expect(poseAt('twist', 1.2).turn).toBeCloseTo(50);
});

describe('영상 전체에 나오는 요소', () => {
  const ad = { kind: 'title', design: 'adMark', text: '광고' } as const;
  const made = addOverlay(base, 7, ad, { whole: true });
  const spanIn = (now: typeof base) => {
    const { start, end } = anchorRange(now, now.overlays[0]);
    return [start, end];
  };

  test('재생선이 어디에 있든 처음부터 끝까지 나오고, 끌어도 그대로다', () => {
    expect(spanIn(made.project)).toEqual([0, 10]);
    expect(moveAnchor(made.project, made.project.overlays[0], 3)).toEqual(made.project.overlays[0]);
  });

  test('컷을 지우거나 옮겨도 남은 영상 전체에 나온다', () => {
    const [first, second] = base.clips;
    expect(spanIn(deleteClip(made.project, first.id))).toEqual([0, 6]);
    expect(spanIn(deleteClip(made.project, second.id))).toEqual([0, 4]);
    const left = deleteClip(made.project, first.id);
    expect(left.overlays[0].clipId).toBe(second.id);
    expect(spanIn(placeClip(made.project, first.id, 1))).toEqual([0, 10]);
    expect(spanIn({ ...made.project, clips: [...base.clips, { ...second, id: 'more' }] })).toEqual([0, 16]);
  });

  test('길이를 자르면 자른 구간에만 나온다', () => {
    const cut = trimAnchor(made.project, made.project.overlays[0], 'end', -4);
    expect(spanOf(cut)).toEqual([0, 6]);
    expect(anchorRange({ ...made.project, clips: [...base.clips, { ...base.clips[1], id: 'more' }] }, cut).end).toBe(6);
  });
});

test('컷 끝까지 나오는 요소는 짧은 컷에서도 3초는 나온다', () => {
  const put = { toCut: true };
  expect(spanOf(addOverlay(base, 4.5, text, put).project.overlays[0])).toEqual([4.5, 10]);
  expect(spanOf(addOverlay(base, 3, text, put).project.overlays[0])).toEqual([3, 6]);
});
