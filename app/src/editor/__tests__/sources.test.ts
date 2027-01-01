import { ART_GROUPS, ART_STICKERS } from '../artStickers';
import { EFFECT_GROUPS, EFFECTS } from '../effects';
import { initialsOf, searchSources } from '../sources';
import { EMOJIS, STICKER_GROUPS, STICKERS } from '../stickers';
import { TAG_GROUPS, TAGS } from '../tags';
import { TEXT_FONTS } from '../textFonts';
import { TITLE_GROUPS, TITLES } from '../titles';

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
  test('효과음 40개는 이름이 겹치지 않고 모두 분류가 있다', () => {
    expect(EFFECTS).toHaveLength(40);
    expect(new Set(EFFECTS.map((effect) => effect.key)).size).toBe(40);
    expect(new Set(EFFECTS.map((effect) => effect.label)).size).toBe(40);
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

  test('글꼴은 열세 가지다', () => {
    expect(TEXT_FONTS).toHaveLength(13);
    expect(new Set(TEXT_FONTS.map((font) => font.key)).size).toBe(13);
  });

  test('그림 스티커 36개는 이름이 겹치지 않고 모두 분류와 파일이 있다', () => {
    expect(ART_STICKERS).toHaveLength(36);
    expect(new Set(ART_STICKERS.map((sticker) => sticker.art)).size).toBe(36);
    expect(new Set(ART_STICKERS.map((sticker) => sticker.label)).size).toBe(36);
    for (const sticker of ART_STICKERS) {
      expect(ART_GROUPS).toContain(sticker.group);
      expect(sticker.asset).toBeTruthy();
    }
    expect(searchSources(ART_STICKERS, 'ㅎㅌ', null).map((sticker) => sticker.art)).toContain('heart-silver');
  });

  test('제목 열 가지는 이름이 겹치지 않고 모두 분류가 있다', () => {
    expect(TITLES).toHaveLength(10);
    expect(new Set(TITLES.map((title) => title.design)).size).toBe(10);
    expect(new Set(TITLES.map((title) => title.label)).size).toBe(10);
    for (const title of TITLES) expect(TITLE_GROUPS).toContain(title.group);
  });

  test('이름표 열다섯 가지는 제목과도 이름이 겹치지 않고 모두 분류가 있다', () => {
    expect(TAGS).toHaveLength(15);
    const all = [...TITLES, ...TAGS];
    expect(new Set(all.map((title) => title.design)).size).toBe(all.length);
    expect(new Set(TAGS.map((tag) => tag.label)).size).toBe(15);
    for (const tag of TAGS) expect(TAG_GROUPS).toContain(tag.group);
  });

  test('광고 이름표는 공정위 지침이 인정하는 말로 영상 전체에 나온다', () => {
    const ads = TAGS.filter((tag) => tag.group === '광고');
    expect(ads.map((tag) => tag.sample)).toEqual(['광고', '상품 협찬']);
    for (const ad of ads) expect(ad.put?.whole).toBe(true);
  });
});
