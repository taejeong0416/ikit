import { addCaption, createProject, MIN_CLIP_SECONDS, spotTime, updateClip, type Clip, type Media } from '../project';
import { addOverlay } from '../overlays';
import { addSound } from '../sounds';
import { keepSpans, keptSpans, quietOf, quietSpans, restOf, type Span } from '../silence';

// 14-talk.mp4(19.8초)에서 0.05초마다 잰 소리 크기(dB). 5.05-6.25초, 9.45-11.05초, 15.27-16.57초에 쉰다
const TALK = [
  -51, -50, -51, -51, -52, -50, -51, -49, -51, -54, -49, -51, -49, -52, -51, -50, -19, -17, -15, -14, -13, -14,
  -34, -17, -15, -15, -13, -13, -14, -23, -44, -48, -27, -15, -14, -12, -15, -13, -14, -16, -17, -22, -22, -15,
  -18, -12, -15, -14, -17, -34, -16, -15, -18, -18, -15, -17, -16, -16, -16, -20, -18, -18, -17, -18, -15, -17,
  -24, -48, -33, -33, -18, -18, -22, -19, -22, -45, -42, -30, -18, -20, -19, -20, -23, -41, -21, -17, -13, -15,
  -33, -19, -22, -19, -41, -43, -22, -19, -17, -13, -13, -21, -43, -50, -50, -52, -51, -49, -50, -48, -51, -49,
  -53, -51, -50, -50, -53, -50, -49, -53, -53, -52, -50, -53, -50, -50, -48, -23, -18, -17, -17, -17, -19, -22,
  -28, -45, -48, -43, -19, -14, -31, -14, -23, -13, -12, -12, -13, -12, -14, -20, -45, -27, -24, -17, -14, -16,
  -34, -24, -19, -17, -12, -14, -26, -20, -12, -19, -17, -17, -13, -15, -15, -13, -18, -16, -19, -35, -15, -16,
  -17, -24, -22, -19, -24, -42, -44, -20, -19, -19, -18, -20, -37, -48, -50, -49, -51, -49, -50, -50, -50, -50,
  -50, -51, -51, -50, -52, -50, -49, -51, -49, -51, -51, -49, -50, -52, -50, -52, -49, -50, -49, -50, -52, -47,
  -49, -26, -13, -11, -17, -21, -12, -13, -22, -40, -15, -10, -15, -17, -18, -16, -31, -39, -14, -22, -13, -12,
  -13, -25, -18, -14, -11, -21, -27, -29, -18, -14, -11, -23, -18, -17, -24, -33, -23, -41, -36, -15, -26, -17,
  -16, -15, -28, -47, -37, -14, -14, -16, -23, -40, -41, -21, -21, -25, -14, -25, -47, -48, -17, -16, -21, -15,
  -17, -33, -32, -18, -16, -19, -14, -16, -15, -14, -34, -18, -19, -18, -32, -27, -23, -24, -31, -51, -51, -50,
  -51, -51, -49, -50, -51, -51, -50, -51, -49, -50, -50, -50, -50, -50, -50, -51, -51, -49, -51, -50, -50, -51,
  -50, -43, -17, -13, -17, -17, -15, -11, -17, -23, -12, -18, -13, -19, -35, -15, -33, -46, -20, -19, -15, -13,
  -15, -16, -21, -21, -16, -25, -30, -35, -27, -18, -17, -19, -25, -46, -51, -50, -52, -52, -51, -52, -48, -49,
  -49, -52, -50, -50, -50, -52, -51, -51, -48, -51, -50, -48, -49, -50, -52, -51, -50, -51, -51, -49, -46, -52,
];

const media = (id: string, duration: number): Media => ({
  id,
  kind: 'video',
  file: `${id}.mp4`,
  duration,
  thumbs: [],
  thumbEvery: 1,
});
const base = createProject('r', [media('a', 19.8), media('b', 6)], null);
const clip = base.clips[0];
const quiet = quietSpans(TALK, 0);
const long = (spans: Span[], seconds: number) => spans.filter(({ start, end }) => end - start >= seconds);
const round = (value: number) => Math.round(value * 100) / 100;

test('말이 끊긴 곳을 0.1초 안에서 찾는다', () => {
  const found = long(quiet, 0.5).filter(({ start, end }) => start > 1 && end < 19);
  const expected = [
    [5.05, 6.25],
    [9.45, 11.05],
    [15.27, 16.57],
  ];
  expect(found).toHaveLength(3);
  found.forEach(({ start, end }, i) => {
    expect(Math.abs(start - expected[i][0])).toBeLessThanOrEqual(0.1);
    expect(Math.abs(end - expected[i][1])).toBeLessThanOrEqual(0.1);
  });
});

test('소리 크기가 고르면 쉬는 곳이 없다', () => {
  expect(quietSpans(Array.from({ length: 200 }, (_, i) => -48 + (i % 4)), 0)).toEqual([]);
  expect(quietSpans([], 0)).toEqual([]);
});

test('찾은 시각은 원본 시각이다', () => {
  const [span] = quietSpans([-10, -10, -10, -50, -50, -10, -10, -10], 7);
  expect([round(span.start), round(span.end)]).toEqual([7.15, 7.25]);
});

test('말 앞뒤에 0.1초를 남기고, 클립의 처음과 끝은 모두 지운다', () => {
  const kept = keptSpans({ ...clip, start: 0, end: 10 }, [{ start: 0, end: 1 }, { start: 4, end: 6 }, { start: 9, end: 10 }], 0.5);
  expect(kept.map(({ start, end }) => [round(start), round(end)])).toEqual([
    [0.9, 4.1],
    [5.9, 9.1],
  ]);
  const cuts = restOf({ ...clip, start: 0, end: 10 }, kept);
  expect(cuts.map(({ start, end }) => [round(start), round(end)])).toEqual([
    [0, 0.9],
    [4.1, 5.9],
    [9.1, 10],
  ]);
  // 지울 구간을 다시 넣으면 남길 구간이 나온다
  expect(restOf({ ...clip, start: 0, end: 10 }, cuts)).toEqual(kept);
});

test('원본에서 잰 소리로 컷에 쓴 구간의 쉬는 곳만 찾는다', () => {
  const spans = long(quietOf({ ...clip, start: 4, end: 10 }, TALK), 0.5);
  expect(spans).toHaveLength(2);
  expect(spans[0].start).toBeCloseTo(5.05, 0);
  expect(spans.every(({ start, end }) => start >= 4 && end <= 10.05)).toBe(true);
});

test('고른 길이보다 짧게 쉰 곳은 둔다', () => {
  const spans = [{ start: 3, end: 3.4 }, { start: 5, end: 5.8 }];
  expect(keptSpans(clip, spans, 1)).toEqual([{ start: 0, end: 19.8 }]);
  expect(keptSpans(clip, spans, 0.5)).toHaveLength(2);
  expect(keptSpans(clip, spans, 0.3)).toHaveLength(3);
  // 2배로 빨리 돌리면 0.8초 쉰 곳은 0.4초로 들린다
  expect(keptSpans({ ...clip, speed: 2 }, spans, 0.5)).toHaveLength(1);
});

test.each([0.5, 1, 3])('남는 조각은 %s배속에서도 최소 길이를 넘고 겹치지 않는다', (speed) => {
  const fast = { ...clip, speed };
  const kept = keptSpans(fast, [...long(quiet, 0), { start: 19.7, end: 19.8 }], 0.3 / speed);
  expect(kept.length).toBeGreaterThan(0);
  kept.forEach(({ start, end }, i) => {
    expect(start).toBeGreaterThanOrEqual(clip.start);
    expect(end).toBeLessThanOrEqual(clip.end);
    expect((end - start) / speed).toBeGreaterThanOrEqual(MIN_CLIP_SECONDS - 1e-9);
    if (i > 0) expect(start).toBeGreaterThan(kept[i - 1].end);
  });
});

describe('꾸민 것', () => {
  const kept = [
    { start: 1, end: 5 },
    { start: 6, end: 12 },
  ];
  const pieces = (project: typeof base): Clip[] => project.clips.slice(0, 2);

  test('클립만 조각으로 바뀌고 마지막 조각이 전환을 갖는다', () => {
    const transition = { kind: 'fade', seconds: 0.5 } as unknown as Clip['transition'];
    const next = keepSpans(updateClip(base, clip.id, { transition }), clip.id, kept);
    expect(next.clips.map(({ start, end, mediaId }) => [mediaId, start, end])).toEqual([
      ['a', 1, 5],
      ['a', 6, 12],
      ['b', 0, 6],
    ]);
    expect(next.clips.map((c) => c.transition)).toEqual([null, transition, null]);
    expect(next.clips[0].id).toBe(clip.id);
  });

  test('남은 장면의 자막은 그대로 있고, 지운 곳에 걸친 자막은 양쪽에 남는다', () => {
    const one = addCaption(base, 2, '남는 자막').project;
    const two = addCaption(one, 4.5, '걸친 자막').project;
    const next = keepSpans(two, clip.id, kept);
    const [first, second] = pieces(next);
    expect(next.captions.map(({ text, clipId, start, end }) => [text, clipId, start, end])).toEqual([
      ['남는 자막', first.id, 2, 4],
      ['걸친 자막', first.id, 4.5, 5],
      ['걸친 자막', second.id, 6, 6.5],
    ]);
  });

  test('지운 곳에만 있던 것은 다음 조각의 처음으로, 다음이 없으면 마지막 조각의 끝으로 옮긴다', () => {
    const captioned = addCaption(base, 15, '끝 자막').project;
    const stuck = addOverlay(captioned, 5.5, { kind: 'blur', shape: 'circle' }).project;
    const source = { name: '소리', file: 's.m4a', length: 1, wave: [] };
    const heard = addSound(stuck, 5.2, 'effect', source).project;
    const next = keepSpans({ ...heard, cover: { clipId: clip.id, at: 18 } }, clip.id, kept);
    const [, second] = pieces(next);
    expect(next.overlays[0]).toMatchObject({ clipId: second.id, at: 6 });
    expect(next.sounds[0]).toMatchObject({ clipId: second.id, at: 6 });
    expect(next.cover).toEqual({ clipId: second.id, at: 12 });
    expect(next.captions[0]).toMatchObject({ clipId: second.id, start: 10, end: 12 });
    expect(spotTime(next, next.cover!)).toBe(10);
  });

  test('다른 클립과 음악은 그대로다', () => {
    const music = addSound(base, 3, 'music', { name: '음악', file: 'm.m4a', length: 30, wave: [] }).project;
    const other = addCaption(music, 21, '둘째 클립').project;
    const next = keepSpans(other, clip.id, kept);
    expect(next.sounds).toEqual(other.sounds);
    expect(next.captions).toEqual(other.captions);
  });
});
