export const PX_PER_SECOND = 60;

export const timeToOffset = (time: number) => time * PX_PER_SECOND;

export function offsetToTime(offset: number, total: number) {
  return Math.min(Math.max(offset / PX_PER_SECOND, 0), total);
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
