import { closeMode, modeOf, trackEntry, type Entry, type Mode, type Tray } from '../mode';
import type { Selection } from '../project';

const pick = (type: NonNullable<Selection>['type']): Selection => ({ type, id: 'x' });

describe('modeOf', () => {
  test('고른 것이 없으면 열어 둔 화면이다', () => {
    const trays: Tray[] = ['home', 'pauses', 'cut', 'captions', 'sound', 'deco', 'screen'];
    for (const tray of trays) expect(modeOf(tray, null)).toBe(tray);
  });
  test('고른 것을 다듬는 화면이 열어 둔 화면보다 먼저다', () => {
    expect(modeOf('sound', pick('clip'))).toBe('cut');
    expect(modeOf('pauses', pick('clip'))).toBe('cut');
    expect(modeOf('home', pick('caption'))).toBe('captions');
    expect(modeOf('home', pick('overlay'))).toBe('deco');
    expect(modeOf('deco', pick('sound'))).toBe('sound');
  });
  test('첫 화면과 화면 도구에서는 컷을 골라도 머문다', () => {
    expect(modeOf('screen', pick('clip'))).toBe('screen');
    expect(modeOf('home', pick('clip'))).toBe('home');
  });
});

describe('closeMode', () => {
  test('컷을 닫으면 열기 전 화면으로 돌아간다', () => {
    expect(closeMode('cut', pick('clip'))).toBe('home');
    expect(closeMode('sound', pick('clip'))).toBe('sound');
    expect(closeMode('cut', pick('overlay'))).toBe('cut');
  });
  test('소리와 꾸미기는 고른 것을 놓은 다음 닫힌다', () => {
    expect(closeMode('sound', pick('sound'))).toBe('sound');
    expect(closeMode('sound', null)).toBe('home');
  });
  test('자막 화면은 고른 자막이 있어도 한 번에 닫힌다', () => {
    expect(closeMode('captions', pick('caption'))).toBe('home');
  });
  test('고른 것이 없으면 첫 화면으로 닫힌다', () => {
    expect(closeMode('captions', null)).toBe('home');
    expect(closeMode('pauses', null)).toBe('home');
  });
});

describe('trackEntry', () => {
  const walk = (...steps: [present: string, mode: Mode, tray: Tray, selection: Selection][]) =>
    steps.reduce<Entry<string>>((was, step) => trackEntry(was, ...step), { present: '처음' });

  test('도구를 열기 전의 값을 닫을 때까지 지킨다', () => {
    expect(walk(['처음', 'captions', 'captions', null], ['고침', 'captions', 'captions', pick('caption')]).tool).toBe('처음');
    expect(walk(['고침', 'captions', 'captions', null], ['고침', 'home', 'home', null]).tool).toBeUndefined();
  });
  test('도구 안에서 하나를 고르면 고르기 전의 값을 따로 둔다', () => {
    const picked = walk(
      ['처음', 'sound', 'sound', null],
      ['음악 넣음', 'sound', 'sound', null],
      ['크기 바꿈', 'sound', 'sound', pick('sound')],
    );
    expect(picked).toMatchObject({ tool: '처음', item: '음악 넣음' });
    const dropped = trackEntry(picked, '크기 바꿈', 'sound', 'sound', null);
    expect(dropped.tool).toBe('처음');
    expect(dropped.item).toBeUndefined();
  });
  test('컷을 나눠 다른 컷이 골라져도 컷 화면을 열기 전의 값을 지킨다', () => {
    expect(walk(['처음', 'cut', 'cut', pick('clip')], ['나눔', 'cut', 'cut', { type: 'clip', id: 'y' }]).tool).toBe('처음');
  });
  test('컷 화면에서 자막 화면으로 바로 가면 자막 화면을 열기 전의 값을 지킨다', () => {
    const cut = walk(['처음', 'cut', 'cut', pick('clip')], ['나눔', 'cut', 'cut', pick('clip')]);
    expect(trackEntry(cut, '나눔', 'captions', 'captions', pick('caption')).tool).toBe('나눔');
  });
  test('도구를 연 채 채팅으로 바꾸면 그 값부터 다시 지킨다', () => {
    const chat = walk(['처음', 'cut', 'cut', pick('clip')], ['채팅', 'home', 'cut', pick('clip')]);
    expect(chat.tool).toBeUndefined();
    expect(trackEntry(chat, '나눔', 'cut', 'cut', pick('clip')).tool).toBe('채팅');
  });
  test('컷 화면에서 스티커를 고르면 스티커를 고르기 전의 값을 따로 둔다', () => {
    const cut = walk(['처음', 'cut', 'cut', pick('clip')], ['나눔', 'cut', 'cut', pick('clip')]);
    const sticker = trackEntry(cut, '나눔', 'deco', 'cut', pick('overlay'));
    expect(trackEntry(sticker, '옮김', 'deco', 'cut', pick('overlay'))).toMatchObject({ tool: '처음', item: '나눔' });
    expect(trackEntry(sticker, '나눔', 'cut', 'cut', pick('clip'))).toMatchObject({ tool: '처음' });
  });
});
