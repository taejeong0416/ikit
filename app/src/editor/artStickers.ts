// scripts/make-stickers.py로 만든 그림 스티커. 그림의 이름은 모양-재질이다
export const ART_GROUPS = ['입체', '물건'] as const;
export type ArtSticker = {
  art: string;
  label: string;
  group: (typeof ART_GROUPS)[number];
  tags: string[];
  // 가로를 세로로 나눈 값
  aspect: number;
  asset: number;
};

const MATERIALS = {
  silver: { label: '은박 풍선', tags: ['은색', '파티', '생일'] },
  chrome: { label: '크롬', tags: ['은색', '금속', '와이투케이'] },
  mint: { label: '민트 유리', tags: ['초록', '투명', '젤리'] },
  blue: { label: '파란 유리', tags: ['하늘색', '투명', '젤리'] },
  dusk: { label: '노을 유리', tags: ['보라', '투명', '젤리'] },
  pink: { label: '분홍 광택', tags: ['핑크', '반짝'] },
  white: { label: '흰 광택', tags: ['하양', '깔끔'] },
  butter: { label: '버터 비누', tags: ['노랑', '크림'] },
  black: { label: '검은 천', tags: ['블랙', '쿠션'] },
};
const SHAPES = {
  heart: { label: '하트', tags: ['사랑', '좋아요', '추천'] },
  bow: { label: '리본', tags: ['선물', '코디'] },
  spark: { label: '반짝이', tags: ['새것', '추천', '별'] },
  flower: { label: '꽃', tags: ['봄', '데이지'] },
  aster: { label: '별표', tags: ['주의', '참고'] },
  note: { label: '음표', tags: ['음악', '노래'] },
  pin: { label: '위치 핀', tags: ['장소', '지도', '맛집'] },
  quotes: { label: '따옴표', tags: ['후기', '말', '인용'] },
  check: { label: '체크', tags: ['확인', '완료', '장점'] },
  A: { label: '글자 A', tags: ['알파벳', '비교'] },
  X: { label: '글자 X', tags: ['알파벳', '아님', '단점'] },
  n0: { label: '숫자 0', tags: ['번호'] },
  n1: { label: '숫자 1', tags: ['번호', '순위', '첫째'] },
  n2: { label: '숫자 2', tags: ['번호', '순위', '둘째'] },
  n3: { label: '숫자 3', tags: ['번호', '순위', '셋째'] },
};

const solid = (shape: keyof typeof SHAPES, material: keyof typeof MATERIALS, asset: number): ArtSticker => ({
  art: `${shape}-${material}`,
  label: `${MATERIALS[material].label} ${SHAPES[shape].label}`,
  group: '입체',
  tags: [...SHAPES[shape].tags, ...MATERIALS[material].tags],
  aspect: 1,
  asset,
});

export const ART_STICKERS: ArtSticker[] = [
  solid('heart', 'silver', require('../../assets/stickers/heart-silver.webp')),
  solid('note', 'blue', require('../../assets/stickers/note-blue.webp')),
  solid('A', 'white', require('../../assets/stickers/A-white.webp')),
  solid('pin', 'chrome', require('../../assets/stickers/pin-chrome.webp')),
  solid('heart', 'butter', require('../../assets/stickers/heart-butter.webp')),
  solid('bow', 'black', require('../../assets/stickers/bow-black.webp')),
  solid('heart', 'mint', require('../../assets/stickers/heart-mint.webp')),
  solid('n2', 'silver', require('../../assets/stickers/n2-silver.webp')),
  solid('bow', 'pink', require('../../assets/stickers/bow-pink.webp')),
  solid('heart', 'dusk', require('../../assets/stickers/heart-dusk.webp')),
  solid('A', 'silver', require('../../assets/stickers/A-silver.webp')),
  solid('spark', 'chrome', require('../../assets/stickers/spark-chrome.webp')),
  solid('flower', 'mint', require('../../assets/stickers/flower-mint.webp')),
  solid('heart', 'blue', require('../../assets/stickers/heart-blue.webp')),
  solid('X', 'silver', require('../../assets/stickers/X-silver.webp')),
  solid('flower', 'butter', require('../../assets/stickers/flower-butter.webp')),
  solid('n3', 'mint', require('../../assets/stickers/n3-mint.webp')),
  solid('check', 'white', require('../../assets/stickers/check-white.webp')),
  solid('aster', 'dusk', require('../../assets/stickers/aster-dusk.webp')),
  solid('heart', 'black', require('../../assets/stickers/heart-black.webp')),
  solid('bow', 'chrome', require('../../assets/stickers/bow-chrome.webp')),
  solid('bow', 'silver', require('../../assets/stickers/bow-silver.webp')),
  solid('flower', 'silver', require('../../assets/stickers/flower-silver.webp')),
  solid('heart', 'chrome', require('../../assets/stickers/heart-chrome.webp')),
  solid('heart', 'pink', require('../../assets/stickers/heart-pink.webp')),
  solid('heart', 'white', require('../../assets/stickers/heart-white.webp')),
  solid('n0', 'silver', require('../../assets/stickers/n0-silver.webp')),
  solid('n1', 'chrome', require('../../assets/stickers/n1-chrome.webp')),
  solid('n1', 'pink', require('../../assets/stickers/n1-pink.webp')),
  solid('quotes', 'blue', require('../../assets/stickers/quotes-blue.webp')),
  solid('spark', 'black', require('../../assets/stickers/spark-black.webp')),
  solid('spark', 'dusk', require('../../assets/stickers/spark-dusk.webp')),
  solid('spark', 'silver', require('../../assets/stickers/spark-silver.webp')),
  {
    art: 'bag',
    label: '가죽 가방',
    group: '물건',
    tags: ['숄더백', '패션', '출근'],
    aspect: 0.553,
    asset: require('../../assets/stickers/bag.webp'),
  },
  {
    art: 'blusher',
    label: '블러셔',
    group: '물건',
    tags: ['볼터치', '화장품', '뷰티'],
    aspect: 0.587,
    asset: require('../../assets/stickers/blusher.webp'),
  },
  {
    art: 'palette',
    label: '섀도 팔레트',
    group: '물건',
    tags: ['아이섀도', '화장품', '뷰티'],
    aspect: 0.867,
    asset: require('../../assets/stickers/palette.webp'),
  },
];

export const artOf = (name: string) => ART_STICKERS.find(({ art }) => art === name)!;
