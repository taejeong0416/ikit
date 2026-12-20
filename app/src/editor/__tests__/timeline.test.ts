import { exportPercent, formatDay, formatTime, formatWhen, offsetToTime, PX_PER_SECOND, timeToOffset } from '../timeline';

test('타임라인 배율', () => {
  expect(PX_PER_SECOND).toBe(60);
  expect(timeToOffset(2.5)).toBe(150);
  expect(offsetToTime(150, 15)).toBe(2.5);
  expect(offsetToTime(-20, 15)).toBe(0);
  expect(offsetToTime(2000, 15)).toBe(15);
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
