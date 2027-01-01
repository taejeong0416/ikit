import {
  clampScale,
  exportPercent,
  formatDay,
  formatTime,
  formatWhen,
  offsetToTime,
  tickStep,
  timeToOffset,
  packRows,
  snapShift,
} from '../timeline';

test('타임라인 배율', () => {
  expect(timeToOffset(2.5, 60)).toBe(150);
  expect(offsetToTime(150, 15, 60)).toBe(2.5);
  expect(offsetToTime(timeToOffset(2.5, 24), 15, 24)).toBe(2.5);
  expect(offsetToTime(-20, 15, 60)).toBe(0);
  expect(offsetToTime(2000, 15, 60)).toBe(15);
});

test('배율은 정한 범위를 벗어나지 않는다', () => {
  expect(clampScale(1)).toBe(8);
  expect(clampScale(61.4)).toBe(61);
  expect(clampScale(900)).toBe(180);
});

test.each([8, 12, 24, 47, 60, 180])('배율 %p에서 눈금 글자가 겹치지 않는다', (scale) => {
  expect(tickStep(scale) * scale).toBeGreaterThanOrEqual(48);
});

test.each([
  [0, '0:00'],
  [4.96, '0:04'],
  [15, '0:15'],
  [75, '1:15'],
])('formatTime %p초는 %p', (time, text) => {
  expect(formatTime(time)).toBe(text);
});

test.each([
  [0, 0, 0],
  [225, 450, 50],
  [450, 450, 100],
])('exportPercent %p/%p은 %p', (completed, total, percent) => {
  expect(exportPercent(completed, total)).toBe(percent);
});

test('formatDay', () => {
  expect(formatDay(new Date(2026, 11, 9))).toBe('12월 9일');
});

test.each([
  [20 * 1000, '방금'],
  [5 * 60 * 1000, '5분 전'],
  [3 * 60 * 60 * 1000, '3시간 전'],
  [5 * 24 * 60 * 60 * 1000, '12월 15일'],
])('formatWhen은 %p밀리초 전을 %p로 적는다', (ago, text) => {
  const now = new Date(2026, 11, 20, 12).getTime();
  expect(formatWhen(now - ago, now)).toBe(text);
});

test('packRows는 겹치는 구간만 다른 줄에 놓는다', () => {
  const range = (start: number, end: number) => ({ start, end });
  expect(packRows([range(0, 3), range(3, 5), range(2, 4)])).toEqual([0, 0, 1]);
  expect(packRows([range(4, 6), range(0, 5)])).toEqual([1, 0]);
  expect(packRows([])).toEqual([]);
});

test('끌던 블록은 가까운 자리에만 붙는다', () => {
  // 1-2초 블록을 4초 경계로 끈다
  expect(snapShift([1, 2], [0, 4, 10], 1.9, 0.15)).toEqual({ shift: 2, at: 4 });
  expect(snapShift([1, 2], [0, 4, 10], 2.95, 0.15)).toEqual({ shift: 3, at: 4 });
  expect(snapShift([1, 2], [0, 4, 10], 1.5, 0.15)).toEqual({ shift: 1.5, at: null });
  expect(snapShift([1], [], 1, 0.15)).toEqual({ shift: 1, at: null });
});
