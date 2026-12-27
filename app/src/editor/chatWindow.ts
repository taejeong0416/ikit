import { size, space } from '../theme';

// 창과 화면 끝 사이
export const EDGE = space.md;
// 창 안의 제목 줄과 입력 줄
export const HEAD = 56;
export const FOOT = 76;

export const LEAST = 190;
export const USUAL = 247;
// 대화가 길어질 때 저절로 커지는 데까지
const GROWN = 300;
const MOST = 420;
// 제목 줄과 입력 줄만 남는 높이
const LOWEST = HEAD + FOOT;
const FOLD_BELOW = 164;
// 창이 가장 클 때 영상 자리로 남기는 높이
const VIDEO = 220;
const VIDEO_TYPING = 130;

// room은 편집기의 높이, inset은 키보드가 가리는 높이
export const mostHeight = (room: number, inset: number | null) => {
  const left = room - size.topBar - 2 * EDGE - (inset ?? 0);
  const [least, video] = inset === null ? [USUAL, VIDEO] : [LOWEST, VIDEO_TYPING];
  return Math.max(least, Math.min(MOST, left - video));
};

// held는 끌어서 맞춘 높이
export const windowHeight = (needed: number, held: number | null, most: number) =>
  Math.min(most, held ?? Math.min(GROWN, Math.max(USUAL, needed)));

export const dragHeight = (from: number, dy: number, most: number) => Math.min(most, Math.max(LOWEST, from - dy));

export const folds = (height: number, most: number) => height < Math.min(FOLD_BELOW, most);
