import {
  buildComposition,
  clipIndexAt,
  coverRect,
  exportBitRate,
  exportOptions,
  exportReducer,
  toFilePath,
  type ExportState,
} from '../composition';

const clips = (...durations: number[]) =>
  durations.map((duration, i) => ({ id: `clip${i + 1}`, path: `/data/clip${i + 1}.mp4`, start: 0, end: duration, muted: false }));

test('buildComposition은 자른 구간과 소리 끄기를 담아 이어 붙인다', () => {
  const composition = buildComposition([
    { id: 'a', path: '/a.mp4', start: 1, end: 4, muted: false },
    { id: 'b', path: '/b.mp4', start: 0, end: 2.5, muted: true },
  ]);
  expect(composition).toEqual({
    duration: 5.5,
    items: [
      { id: 'a', path: '/a.mp4', compositionStartTime: 0, startTime: 1, duration: 3, audio: true, maxLongSide: 1920 },
      { id: 'b', path: '/b.mp4', compositionStartTime: 3, startTime: 0, duration: 2.5, audio: false, maxLongSide: 1920 },
    ],
  });
});

test('exportBitRate는 가로×세로×fps×0.15를 반올림한다', () => {
  expect(exportBitRate(1080, 1920, 30)).toBe(9331200);
  expect(exportBitRate(1081, 1921, 30)).toBe(9344705);
});

test('exportOptions는 1080x1920 30fps H.264 9331200bps다', () => {
  expect(exportOptions()).toEqual({
    width: 1080,
    height: 1920,
    frameRate: 30,
    codec: 'h264',
    bitRate: 9331200,
  });
});

test('coverRect는 비율을 지키며 가운데를 잘라 낸다', () => {
  expect(coverRect(1920, 1080, 1080, 1920)).toEqual({ x: 656.25, y: 0, width: 607.5, height: 1080 });
  expect(coverRect(1080, 1920, 1080, 1920)).toEqual({ x: 0, y: 0, width: 1080, height: 1920 });
  expect(coverRect(1080, 2400, 1080, 1920)).toEqual({ x: 0, y: 240, width: 1080, height: 1920 });
});

test('clipIndexAt은 구간 경계와 범위 밖 시각을 처리한다', () => {
  const c = buildComposition(clips(5, 5, 5));
  expect(clipIndexAt(c, -1)).toBe(0);
  expect(clipIndexAt(c, 0)).toBe(0);
  expect(clipIndexAt(c, 4.999)).toBe(0);
  expect(clipIndexAt(c, 5)).toBe(1);
  expect(clipIndexAt(c, 10)).toBe(2);
  expect(clipIndexAt(c, 15)).toBe(2);
  expect(clipIndexAt(c, 20)).toBe(2);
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

