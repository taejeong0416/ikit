import type { Selection } from './project';

// 첫 화면, 편집 가이드, 그 둘에서 여는 도구 화면
export type Origin = 'home' | 'guide';
export type Tray = Origin | 'cut' | 'captions' | 'sound' | 'deco' | 'screen';
export type Mode = Tray;

const MODE_OF: Record<NonNullable<Selection>['type'], Mode> = {
  clip: 'cut',
  caption: 'captions',
  overlay: 'deco',
  sound: 'sound',
};

// 고른 것이 있으면 그것을 다듬는 화면을 보인다. 첫 화면에서는 컷을 골라도 머문다
export const modeOf = (tray: Tray, selection: Selection): Mode =>
  !selection || (tray === 'home' && selection.type === 'clip') ? tray : MODE_OF[selection.type];

// 컷 화면의 컷과 자막 화면의 자막. 늘 고르고 있다
const holds = (tray: Tray, selection: NonNullable<Selection>) =>
  (tray === 'cut' || tray === 'captions') && MODE_OF[selection.type] === tray;

// 고른 것을 먼저 놓고, 놓을 것이 없으면 도구를 연 화면으로 간다. 컷과 자막 화면은 고른 것이 있어도 바로 닫는다
export function closeMode(tray: Tray, selection: Selection, origin: Origin): Tray {
  if (selection && !holds(tray, selection)) return tray;
  return tray === 'guide' ? 'home' : origin;
}

// X로 닫을 때 돌아갈 값. tool은 도구를 열기 전, item은 그 안에서 하나를 고르기 전
export type Entry<T> = { present: T; tray?: Tray; tool?: T; picked?: NonNullable<Selection>['type']; item?: T };

export function trackEntry<T>(was: Entry<T>, present: T, mode: Mode, tray: Tray, selection: Selection): Entry<T> {
  if (mode === 'home' || mode === 'guide') return { present };
  const tool = tray === was.tray ? was.tool : was.present;
  if (!selection || holds(tray, selection)) return { present, tray, tool };
  const picked = selection.type;
  return { present, tray, tool, picked, item: picked === was.picked ? was.item : was.present };
}
