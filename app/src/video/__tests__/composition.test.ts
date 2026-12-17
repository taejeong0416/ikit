import {
  CAPTIONS,
  buildComposition,
  captionLayout,
  captionText,
  clipIndexAt,
  coverRect,
  exportBitRate,
  exportButtonState,
  exportOptions,
  exportReducer,
  exportStatusText,
  formatGiB,
  formatMB,
  formatSeconds,
  saveResultMessage,
  toFilePath,
  type ExportState,
} from '../composition';
import { toDisplayText } from '../../text/wordJoiner';

const clips = (...durations: number[]) =>
  durations.map((duration, i) => ({ id: `clip${i + 1}`, path: `/data/clip${i + 1}.mp4`, duration }));

describe('buildComposition', () => {
  test('5, 5, 5초 클립은 0, 5, 10초에 시작하고 전체 15초다', () => {
    const c = buildComposition(clips(5, 5, 5));
    expect(c.duration).toBe(15);
    expect(c.items.map((i) => i.compositionStartTime)).toEqual([0, 5, 10]);
    c.items.forEach((item, i) => {
      expect(item.id).toBe(`clip${i + 1}`);
      expect(item.path).toBe(`/data/clip${i + 1}.mp4`);
      expect(item.startTime).toBe(0);
      expect(item.duration).toBe(5);
      expect((item as { audio?: unknown }).audio).toBe(true);
      expect((item as { maxLongSide?: unknown }).maxLongSide).toBe(1920);
    });
  });

  test('8초 클립은 5초로 줄고, 3초 클립 다음 클립은 3초에 시작한다', () => {
    const c = buildComposition(clips(8, 3, 5));
    expect(c.items.map((i) => i.duration)).toEqual([5, 3, 5]);
    expect(c.items.map((i) => i.compositionStartTime)).toEqual([0, 5, 8]);
    expect(c.duration).toBe(13);
    const d = buildComposition(clips(3, 5));
    expect(d.items[1].compositionStartTime).toBe(3);
  });

  test('클립 0개, 4개, 길이 0, 음수 길이는 오류를 던진다', () => {
    expect(() => buildComposition([])).toThrow();
    expect(() => buildComposition(clips(5, 5, 5, 5))).toThrow();
    expect(() => buildComposition(clips(5, 0))).toThrow();
    expect(() => buildComposition(clips(-1))).toThrow();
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
    const done = exportReducer(progressed, { type: 'done', elapsedMs: 12345, bytes: 9876543, path: '/data/x.mp4' });
    expect(done).toEqual({ status: 'done', elapsedMs: 12345, bytes: 9876543, path: '/data/x.mp4' });
    const failed = exportReducer(progressed, { type: 'fail', message: 'boom' });
    expect(failed).toEqual({ status: 'failed', message: 'boom' });
  });

  test('진행 중 start는 그대로이고, 완료나 실패 뒤 start는 새로 시작한다', () => {
    const progressing: ExportState = { status: 'exporting', completed: 120, total: 450 };
    expect(exportReducer(progressing, { type: 'start' })).toBe(progressing);
    const restart = { status: 'exporting', completed: 0, total: 0 };
    expect(
      exportReducer({ status: 'done', elapsedMs: 1, bytes: 1, path: '/a' }, { type: 'start' }),
    ).toEqual(restart);
    expect(exportReducer({ status: 'failed', message: 'x' }, { type: 'start' })).toEqual(restart);
  });
});

test('exportButtonState는 글꼴과 진행 상태로 버튼을 정한다', () => {
  expect(exportButtonState('loading', false)).toEqual({ label: '글꼴 로드 중', enabled: false });
  expect(exportButtonState('failed', false)).toEqual({ label: '글꼴 로드 실패', enabled: false });
  expect(exportButtonState('loaded', true)).toEqual({ label: '내보내는 중', enabled: false });
  expect(exportButtonState('loaded', false)).toEqual({ label: '내보내기', enabled: true });
});

test('exportStatusText는 상태별 문구를 만든다', () => {
  expect(exportStatusText({ status: 'idle' })).toBe('');
  expect(exportStatusText({ status: 'exporting', completed: 0, total: 0 })).toBe('준비 중');
  expect(exportStatusText({ status: 'exporting', completed: 120, total: 450 })).toBe('120/450 프레임');
  expect(
    exportStatusText({ status: 'done', elapsedMs: 12345, bytes: 9876543, path: '/data/x.mp4' }),
  ).toBe('완료: 12.3 초, 9.9 MB, /data/x.mp4');
  expect(exportStatusText({ status: 'failed', message: 'boom' })).toBe('내보내기 실패: boom');
});

test('단위 변환은 정해진 기준과 자릿수를 따른다', () => {
  expect(formatSeconds(12345)).toBe('12.3');
  expect(formatMB(9876543)).toBe('9.9');
  expect(formatGiB(8589934592)).toBe('8.0');
  expect(formatGiB(6000000000)).toBe('5.6');
});

test('toFilePath는 file:// 앞부분만 뗀다', () => {
  expect(toFilePath('file:///data/user/0/x.mp4')).toBe('/data/user/0/x.mp4');
  expect(toFilePath('/data/x.mp4')).toBe('/data/x.mp4');
});

test('saveResultMessage는 성공과 실패 문구를 만든다', () => {
  expect(saveResultMessage({ ok: true })).toBe('갤러리에 저장함');
  const denied = saveResultMessage({ ok: false, reason: '권한 거부' });
  expect(denied.startsWith('갤러리 저장 실패: ')).toBe(true);
  expect(denied).toContain('권한 거부');
  const failed = saveResultMessage({ ok: false, reason: '디스크 공간 부족' });
  expect(failed.startsWith('갤러리 저장 실패: ')).toBe(true);
  expect(failed).toContain('디스크 공간 부족');
});

test('captionText는 자막에 toDisplayText를 적용한다', () => {
  expect(CAPTIONS[1]).toBe('CapCut보다 편한 편집 앱으로 3개월간 꾸준히 써 봤어요');
  expect(captionText(1)).toBe(toDisplayText(CAPTIONS[1]));
  expect(captionText(1)).toContain('\u2060');
});

test('captionLayout은 문단과 상자 위치를 정한다', () => {
  expect(captionLayout(140)).toEqual({
    paragraph: { x: 60, y: 1540 },
    box: { x: 36, y: 1516, width: 1008, height: 188 },
  });
});
