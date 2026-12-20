// 배율은 1초를 그리는 너비(dp)다
export const DEFAULT_SCALE = 60;
const MIN_SCALE = 8;
const MAX_SCALE = 180;
const TICK_STEPS = [1, 2, 5, 10, 30];
const TICK_WIDTH = 48;

export const clampScale = (scale: number) => Math.round(Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE));

// 눈금 글자가 겹치지 않는 가장 좁은 간격(초)
export const tickStep = (scale: number) => TICK_STEPS.find((step) => step * scale >= TICK_WIDTH) ?? 60;

export const timeToOffset = (time: number, scale: number) => time * scale;

export function offsetToTime(offset: number, total: number, scale: number) {
  return Math.min(Math.max(offset / scale, 0), total);
}

export function formatTime(time: number) {
  const seconds = Math.floor(time);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function exportPercent(completed: number, total: number) {
  return total > 0 ? Math.round((completed / total) * 100) : 0;
}

export const formatDay = (date: Date) => `${date.getMonth() + 1}월 ${date.getDate()}일`;

export function formatWhen(at: number, now: number) {
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  return formatDay(new Date(at));
}
