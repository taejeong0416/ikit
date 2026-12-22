import { closeMode, modeOf, type Tray } from '../mode';
import type { Selection } from '../project';

const pick = (type: NonNullable<Selection>['type']): Selection => ({ type, id: 'x' });

describe('modeOf', () => {
  test('고른 것이 없으면 열어 둔 화면이다', () => {
    const trays: Tray[] = ['home', 'guide', 'captions', 'sound', 'deco', 'screen'];
    for (const tray of trays) expect(modeOf(tray, null)).toBe(tray);
  });
  test('고른 것을 다듬는 화면이 열어 둔 화면보다 먼저다', () => {
    expect(modeOf('home', pick('clip'))).toBe('cut');
    expect(modeOf('sound', pick('clip'))).toBe('cut');
    expect(modeOf('home', pick('caption'))).toBe('captions');
    expect(modeOf('home', pick('overlay'))).toBe('deco');
    expect(modeOf('deco', pick('sound'))).toBe('sound');
  });
});

describe('closeMode', () => {
  test('컷을 닫으면 열기 전 화면으로 돌아간다', () => {
    expect(closeMode('home', pick('clip'), 'home')).toBe('home');
    expect(closeMode('sound', pick('clip'), 'home')).toBe('sound');
  });
  test('소리와 꾸미기는 고른 것을 놓은 다음 닫힌다', () => {
    expect(closeMode('sound', pick('sound'), 'home')).toBe('sound');
    expect(closeMode('sound', null, 'home')).toBe('home');
  });
  test('자막 화면은 고른 자막이 있어도 한 번에 닫힌다', () => {
    expect(closeMode('captions', pick('caption'), 'home')).toBe('home');
  });
  test('가이드에서 연 도구는 가이드로 돌아가고, 가이드는 첫 화면으로 닫힌다', () => {
    expect(closeMode('captions', null, 'guide')).toBe('guide');
    expect(closeMode('guide', null, 'guide')).toBe('home');
  });
});
