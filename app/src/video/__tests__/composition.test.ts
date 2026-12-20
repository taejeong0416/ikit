import { createProject, toggleMute, trimClip, updateClip, type Media } from '../../editor/project';
import { addSound, updateSound } from '../../editor/sounds';
import {
  buildComposition,
  exportBitRate,
  exportOptions,
  exportReducer,
  toFilePath,
  type ExportState,
} from '../composition';

const media = (id: string, duration: number, kind: Media['kind'] = 'video'): Media => ({
  id,
  kind,
  file: `${id}.mp4`,
  duration,
  thumbs: [],
  thumbEvery: 1,
});
const pathOf = (file: string) => `/${file}`;

test('buildComposition은 영상과 소리를 자른 구간대로 이어 붙인다', () => {
  const base = createProject('r', [media('a', 4), media('b', 6)], null);
  const [a, b] = base.clips.map((c) => c.id);
  const project = toggleMute(updateClip(trimClip(base, a, 'start', 1), a, { speed: 2 }), b);
  const shared = { maxLongSide: 1920, audio: false };
  expect(buildComposition(project, pathOf)).toEqual({
    duration: 7.5,
    items: [
      { id: a, path: '/a.mp4', compositionStartTime: 0, startTime: 1, duration: 1.5, speed: 2, ...shared },
      {
        kind: 'audio',
        id: `${a}:sound`,
        path: '/a.mp4',
        compositionStartTime: 0,
        startTime: 1,
        duration: 1.5,
        speed: 2,
        volume: 1,
      },
      { id: b, path: '/b.mp4', compositionStartTime: 1.5, startTime: 0, duration: 6, speed: 1, ...shared },
    ],
  });
});

test('전환에 걸친 영상은 앞뒤로 더 읽고, 소리와 전체 길이는 그대로다', () => {
  const base = createProject('r', [media('a', 4), media('b', 6)], null);
  const [a, b] = base.clips.map((c) => c.id);
  const trimmed = trimClip(trimClip(base, a, 'end', -2), b, 'start', 0.2);
  const project = updateClip(trimmed, a, { transition: { kind: 'dissolve', seconds: 1 } });
  const { items, duration } = buildComposition(project, pathOf);
  expect(duration).toBe(7.8);
  const find = (id: string) => items.find((item) => item.id === id)!;
  expect(find(a)).toMatchObject({ compositionStartTime: 0, startTime: 0, duration: 2.5 });
  expect(find(b).compositionStartTime).toBeCloseTo(1.8);
  expect(find(b).startTime).toBeCloseTo(0);
  expect(find(`${a}:sound`)).toMatchObject({ compositionStartTime: 0, duration: 2 });
  expect(find(`${b}:sound`)).toMatchObject({ compositionStartTime: 2, startTime: 0.2 });
});

test('넣은 소리는 정한 시각, 크기, 서서히 변하는 시간대로 나온다', () => {
  const base = createProject('r', [media('a', 4), media('b', 6)], null);
  const source = { name: '음악', file: 's.mp3', length: 60, wave: [] };
  const added = addSound(base, 3, 'music', source);
  const project = updateSound(added.project, added.id, { volume: 0.4, fadeIn: 2, fadeOut: 3 });
  expect(buildComposition(project, pathOf).items.at(-1)).toEqual({
    kind: 'audio',
    id: added.id,
    path: '/s.mp3',
    compositionStartTime: 3,
    startTime: 0,
    duration: 7,
    volume: 0.4,
    audioFadeIn: 2,
    audioFadeOut: 3,
  });
});

test('사진 클립은 길이만 차지한다', () => {
  const project = createProject('r', [media('p', 3600, 'image'), media('a', 4)], null);
  const { items, duration } = buildComposition(project, pathOf);
  expect(duration).toBe(7);
  expect(items.map((item) => item.compositionStartTime)).toEqual([3, 3]);
});

test('exportBitRate는 가로×세로×fps×0.15를 반올림한다', () => {
  expect(exportBitRate(1080, 1920, 30)).toBe(9331200);
  expect(exportBitRate(1081, 1921, 30)).toBe(9344705);
});

test('exportOptions는 비율에 맞는 크기의 30fps H.264다', () => {
  expect(exportOptions('9:16')).toEqual({
    width: 1080,
    height: 1920,
    frameRate: 30,
    codec: 'h264',
    bitRate: 9331200,
  });
  expect(exportOptions('1:1')).toMatchObject({ width: 1080, height: 1080, bitRate: 5248800 });
});

describe('exportReducer', () => {
  const idle: ExportState = { status: 'idle' };

  test('대기, 진행, 완료, 실패 상태로 바뀐다', () => {
    const started = exportReducer(idle, { type: 'start' });
    expect(started).toEqual({ status: 'exporting', completed: 0, total: 0 });
    const progressed = exportReducer(started, { type: 'progress', completed: 120, total: 450 });
    expect(progressed).toEqual({ status: 'exporting', completed: 120, total: 450 });
    const done = exportReducer(progressed, { type: 'done', path: '/data/x.mp4' });
    expect(done).toEqual({ status: 'done', path: '/data/x.mp4' });
    const failed = exportReducer(progressed, { type: 'fail', message: 'boom' });
    expect(failed).toEqual({ status: 'failed', message: 'boom' });
  });

  test('진행 중 start는 그대로이고, 완료나 실패 뒤 start는 새로 시작한다', () => {
    const progressing: ExportState = { status: 'exporting', completed: 120, total: 450 };
    expect(exportReducer(progressing, { type: 'start' })).toBe(progressing);
    const restart = { status: 'exporting', completed: 0, total: 0 };
    expect(
      exportReducer({ status: 'done', path: '/a' }, { type: 'start' }),
    ).toEqual(restart);
    expect(exportReducer({ status: 'failed', message: 'x' }, { type: 'start' })).toEqual(restart);
  });
});

test('toFilePath는 file:// 앞부분만 뗀다', () => {
  expect(toFilePath('file:///data/user/0/x.mp4')).toBe('/data/user/0/x.mp4');
  expect(toFilePath('/data/x.mp4')).toBe('/data/x.mp4');
});

