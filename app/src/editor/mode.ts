import type { Selection } from './project';

// 첫 화면, 편집 가이드, 그 둘에서 여는 도구 화면
export type Origin = 'home' | 'guide';
export type Tray = Origin | 'captions' | 'sound' | 'deco' | 'screen';
export type Mode = Tray | 'cut';

const MODE_OF: Record<NonNullable<Selection>['type'], Mode> = {
  clip: 'cut',
  caption: 'captions',
  overlay: 'deco',
  sound: 'sound',
};

// 고른 것이 있으면 그것을 다듬는 화면을 보인다
export const modeOf = (tray: Tray, selection: Selection): Mode => (selection ? MODE_OF[selection.type] : tray);

// 고른 것을 먼저 놓고, 놓을 것이 없으면 도구를 연 화면으로 간다. 자막 화면은 고른 자막이 있어도 바로 닫는다
export function closeMode(tray: Tray, selection: Selection, origin: Origin): Tray {
  const inList = selection?.type === 'caption' && tray === 'captions';
  if (selection && !inList) return tray;
  return tray === 'guide' ? 'home' : origin;
}
