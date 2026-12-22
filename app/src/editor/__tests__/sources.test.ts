import { EFFECT_GROUPS, EFFECTS } from '../effects';
import { initialsOf, searchSources } from '../sources';
import { EMOJIS, STICKER_GROUPS, STICKERS } from '../stickers';
import { TEXT_FONTS } from '../textFonts';

const items = [
  { label: '두둥', group: '긴장', tags: ['등장', '반전'] },
  { label: '뽀글', group: '전환', tags: ['물방울', '오프닝'] },
  { label: '띠링', group: '알림', tags: ['알림음', '메시지'] },
];

describe('소스 검색', () => {
  test('빈 검색어는 모두 보여 준다', () => {
    expect(searchSources(items, '  ', null)).toEqual(items);
  });

  test('이름과 쓰임 낱말의 일부로 찾는다', () => {
    expect(searchSources(items, '두', null).map((item) => item.label)).toEqual(['두둥']);
    expect(searchSources(items, '오프닝', null).map((item) => item.label)).toEqual(['뽀글']);
  });

  test('초성만 쳐도 찾는다', () => {
    expect(initialsOf('물방울 2개')).toBe('ㅁㅂㅇ2ㄱ');
    expect(searchSources(items, 'ㄷㄷ', null).map((item) => item.label)).toEqual(['두둥']);
    expect(searchSources(items, 'ㅁㅅㅈ', null).map((item) => item.label)).toEqual(['띠링']);
  });

  test('띄어쓰기와 대소문자는 가리지 않는다', () => {
    const fonts = [{ label: 'Wanted Sans', group: '제목' }];
    expect(searchSources(fonts, 'wantedsans', null)).toEqual(fonts);
    expect(searchSources(items, '메 시 지', null).map((item) => item.label)).toEqual(['띠링']);
  });

  test('분류를 고르면 그 분류 안에서만 찾는다', () => {
    expect(searchSources(items, '', '알림').map((item) => item.label)).toEqual(['띠링']);
    expect(searchSources(items, '두둥', '알림')).toEqual([]);
  });

  test('줄을 바꾼 자막도 문구의 일부와 초성으로 찾는다', () => {
    const lines = [
      { label: '아침마다\n딱 하루 10분', group: '' },
      { label: '물부터 마셔요', group: '' },
    ];
    expect(searchSources(lines, '아침마다 딱', null)).toEqual([lines[0]]);
    expect(searchSources(lines, 'ㅁㅂㅌ', null)).toEqual([lines[1]]);
  });

  test('맞는 것이 없으면 빈 목록이다', () => {
    expect(searchSources(items, '폭죽', null)).toEqual([]);
  });
});

describe('소스 목록', () => {
  test('효과음 32개는 이름이 겹치지 않고 모두 분류가 있다', () => {
    expect(EFFECTS).toHaveLength(32);
    expect(new Set(EFFECTS.map((effect) => effect.key)).size).toBe(32);
    expect(new Set(EFFECTS.map((effect) => effect.label)).size).toBe(32);
    for (const effect of EFFECTS) expect(EFFECT_GROUPS).toContain(effect.group);
  });

  test('도형 스티커 25개는 예전 이름을 지키고 모두 분류가 있다', () => {
    expect(STICKERS).toHaveLength(25);
    const names = STICKERS.map((sticker) => sticker.name);
    expect(new Set(names).size).toBe(25);
    const old = ['arrow', 'ring', 'underline', 'lines', 'heart', 'star', 'sparkle', 'burst', 'bubble', 'check', 'cross'];
    for (const name of old) expect(names).toContain(name);
    for (const sticker of STICKERS) {
      expect(STICKER_GROUPS).toContain(sticker.group);
      expect(sticker.path).toMatch(/^M[\d. ]/);
      expect(sticker.path).not.toContain('NaN');
    }
  });

  test('이모지마다 한국어 이름이 있다', () => {
    expect(EMOJIS.length).toBeGreaterThanOrEqual(48);
    expect(new Set(EMOJIS.map((emoji) => emoji.text)).size).toBe(EMOJIS.length);
    for (const emoji of EMOJIS) expect(emoji.label).toMatch(/[가-힣]/);
  });

  test('글꼴은 아홉 가지다', () => {
    expect(TEXT_FONTS).toHaveLength(9);
    expect(new Set(TEXT_FONTS.map((font) => font.key)).size).toBe(9);
  });
});
