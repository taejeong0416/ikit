import { TAGS } from './tags';
import type { TitleFontKey } from './textFonts';

// 아래에서 위로 쌓는 글자 둘레의 선. 길이는 모두 화면 폭을 100으로 본 값이고, blur가 있으면 번지게 그린다
export type Stroke = { color: string; width: number; blur?: number };
export type LineLook = {
  font: TitleFontKey;
  size: number;
  color: string;
  // 이 줄이 차지하는 높이
  height: number;
  // 모양이 다른 줄 사이에 더 띄우는 거리
  gap?: number;
  // 가로로 늘이는 배율
  stretch?: number;
  // 기울인 각도
  slant?: number;
  // 글자 크기를 1로 본 글자 사이
  spacing?: number;
  // 없으면 가운데. left와 right는 그쪽 가장자리의 자리
  left?: number;
  right?: number;
  strokes?: Stroke[];
  crayon?: boolean;
  back?: { kind: 'block' | 'mine' | 'yours' | 'inkPen' | 'paperPen'; color: string; height: number; padding: number };
  numbered?: boolean;
};
// 처음 넣을 때의 자리와 길이. toCut은 재생선이 놓인 컷의 끝까지, whole은 영상 전체
export type Put = { x?: number; y?: number; rotation?: number; toCut?: boolean; whole?: boolean };
export const TITLE_GROUPS = ['제목', '목록', '말'] as const;
export type TitleDesign = {
  design: string;
  label: string;
  group: string;
  tags: string[];
  sample: string;
  // 줄마다의 모양. 줄이 더 많으면 마지막 모양을 되풀이한다
  looks: LineLook[];
  // 이 차례부터 나오는 줄의 뒤에 까는 반투명한 종이
  sheetFrom?: number;
  // 모든 줄을 함께 감싸는 바탕. side와 edge는 글 옆과 위아래의 여백
  box?: { color: string; opacity?: number; side: number; edge: number; round?: boolean };
  rotation?: number;
  put?: Put;
};

const INK = '#17181A';
const WHITE = '#FFFFFF';
const serif = (color: string): LineLook => ({
  font: 'myeongjo',
  size: 14.2,
  color,
  height: 17.2,
  gap: 6.4,
  strokes: [
    { color: INK, width: 0.95 },
    { color, width: 0.22 },
  ],
});
const crayon: LineLook = {
  font: 'dokdo',
  size: 19.5,
  color: WHITE,
  height: 17.3,
  gap: 5.6,
  spacing: -0.01,
  strokes: [{ color: WHITE, width: 0.3 }],
  crayon: true,
};
const memo: LineLook = {
  font: 'gaegu',
  size: 6.2,
  color: WHITE,
  height: 9.2,
  back: { kind: 'block', color: '#000000', height: 9.3, padding: 2.5 },
};
const chat = (kind: 'mine' | 'yours'): LineLook => ({
  font: 'pretendard400',
  size: 4.5,
  color: kind === 'mine' ? WHITE : '#111111',
  height: 12.4,
  ...(kind === 'mine' ? { right: 90 } : { left: 10 }),
  back: { kind, color: kind === 'mine' ? '#0A6CFF' : '#E3E4E6', height: 8.4, padding: 3.8 },
});
const wide = (left: number): LineLook => ({
  font: 'doHyeon',
  size: 12.8,
  color: WHITE,
  height: 16.3,
  gap: left === 15 ? 5 : 0,
  left,
  stretch: 1.4,
  strokes: [
    { color: WHITE, width: 1.6, blur: 0.75 },
    { color: '#3A3C40', width: 0.6 },
  ],
});
const puffy = (size: number, color: string, stretch: number, gap: number): LineLook => ({
  font: 'dongle',
  size,
  color,
  height: size * 0.98,
  gap,
  stretch,
  strokes: [
    { color: WHITE, width: 4, blur: 0.75 },
    { color: WHITE, width: 3.3 },
    { color: INK, width: 1 },
  ],
});
const slim: LineLook = {
  font: 'pretendard400',
  size: 16.4,
  color: WHITE,
  height: 21,
  stretch: 0.74,
  strokes: [{ color: '#5A5054', width: 0.55 }],
};
const penned = (color: string, back?: LineLook['back']): LineLook => ({
  font: 'pen',
  size: 9.6,
  color,
  height: back ? 12.4 : 9.6,
  strokes: [{ color, width: 0.2 }],
  back,
});

export const TITLES: TitleDesign[] = [
  {
    design: 'serif',
    label: '외곽선 명조',
    group: '제목',
    tags: ['연두', '감성', '패션'],
    sample: '매일 드는 출근 가방 4개.zip\n가방 하나로\n일주일 내내\n출근하는 이유',
    looks: [
      {
        font: 'pretendard600',
        size: 5.9,
        color: '#111111',
        height: 9.2,
        stretch: 0.8,
        back: { kind: 'block', color: '#B8FBB2', height: 9.2, padding: 1.7 },
      },
      serif(WHITE),
      serif(WHITE),
      serif('#B8FBB2'),
    ],
  },
  {
    design: 'crayon',
    label: '크레용',
    group: '제목',
    tags: ['분홍', '손글씨', '일상'],
    sample: '3년차 옷장 정리 기록\n겨울옷\n니트세벌\n정리하기',
    looks: [
      {
        font: 'pretendard400',
        size: 5.3,
        color: '#111111',
        height: 7.4,
        stretch: 0.93,
        slant: -10,
        back: { kind: 'block', color: '#FBC9DF', height: 7.4, padding: 2.6 },
      },
      crayon,
    ],
  },
  {
    design: 'latin',
    label: '영문 세리프',
    group: '제목',
    tags: ['하늘색', '여행', '브이로그'],
    sample: 'SEONGSU\n겨울에 입는 코트 3',
    looks: [
      { font: 'cormorant', size: 17.6, color: WHITE, height: 17, spacing: -0.01 },
      {
        font: 'pretendard400',
        size: 3.9,
        color: '#111111',
        height: 7,
        gap: 1.8,
        spacing: 0.16,
        back: { kind: 'block', color: '#BFE6FA', height: 5.5, padding: 2.2 },
      },
    ],
  },
  {
    design: 'puffy',
    label: '분홍과 연두',
    group: '제목',
    tags: ['귀여운', '동글', '질문'],
    sample: '용돈? 그게 뭔데...\n1년차 자취생\n주말에 얼마 쓸까?',
    looks: [
      { font: 'gaegu', size: 6.2, color: '#111111', height: 8, slant: -9, strokes: [{ color: WHITE, width: 1.5 }] },
      puffy(18.2, '#FBCFE0', 0.98, 2.8),
      puffy(20, '#C8F751', 0.9, 1),
    ],
  },
  {
    design: 'mixed',
    label: '굵기 섞기',
    group: '제목',
    tags: ['분홍', '나들이', '클로버'],
    sample: '코트 입고\n성수동\n나들이',
    looks: [
      slim,
      {
        font: 'blackHan',
        size: 22,
        color: WHITE,
        height: 26,
        stretch: 1.12,
        strokes: [
          { color: '#F0B5CA', width: 1.5 },
          { color: '#6B4654', width: 0.4 },
        ],
      },
      slim,
    ],
  },
  {
    design: 'memo',
    label: '손글씨 메모',
    group: '목록',
    tags: ['번호', '팁', '정리'],
    sample:
      'POV. 화장품 정리하다가\n알게 된 내 진짜 취향\n같은 색 틴트만 일곱 개 있음\n안 쓰는 팔레트가 제일 비쌌음\n결국 매일 쓰는 건 세 개뿐임\n세일이라고 산 건 다 후회함\n그래도 새로 나오면 또 삼',
    looks: [
      memo,
      memo,
      { font: 'gaegu', size: 5, color: '#111111', height: 7.75, gap: 9.5, left: 10.2, numbered: true },
    ],
    sheetFrom: 2,
  },
  {
    design: 'chat',
    label: '대화와 넓은 고딕',
    group: '말',
    tags: ['말풍선', '메시지', '공감'],
    sample: '엄마 나 가방 샀어\n그거 집에 있잖니...\n3년차\n가방수집\n하나만들기',
    looks: [chat('mine'), chat('yours'), wide(15), wide(30), wide(14)],
  },
  {
    design: 'inkPen',
    label: '검은 펜 말풍선',
    group: '말',
    tags: ['한마디', '손글씨', '소식'],
    sample: '월급날 샀음!',
    looks: [penned(WHITE, { kind: 'inkPen', color: '#0B0B0C', height: 11.5, padding: 3.7 })],
    rotation: -4,
  },
  {
    design: 'paperPen',
    label: '흰 펜 말풍선',
    group: '말',
    tags: ['한마디', '손글씨', '속마음'],
    sample: '이건 못 참지',
    looks: [penned('#111111', { kind: 'paperPen', color: WHITE, height: 11.5, padding: 3.7 })],
    rotation: 5,
  },
  {
    design: 'rays',
    label: '빛나는 한마디',
    group: '말',
    tags: ['강조', '손글씨', '주황'],
    sample: '또 샀어?',
    looks: [penned(WHITE)],
    rotation: -7,
  },
];

export const isTag = (design: string) => TAGS.some((tag) => tag.design === design);
export const titleOf = (design: string) => [...TITLES, ...TAGS].find((title) => title.design === design) ?? TITLES[0];

// y는 첫 줄의 위를 0으로 본 줄의 가운데
export type TitleLine = { text: string; look: LineLook; index: number; y: number };

// 비운 줄은 그리지 않고 자리도 차지하지 않는다. 모양은 비운 줄까지 센 차례로 정한다
export function layoutTitle(design: string, text: string): { lines: TitleLine[]; height: number } {
  const { looks } = titleOf(design);
  const lines: TitleLine[] = [];
  let bottom = 0;
  let count = 0;
  text.split('\n').forEach((raw, index) => {
    const line = raw.trim();
    if (line === '') return;
    const look = looks[Math.min(index, looks.length - 1)];
    const before = lines.at(-1);
    if (before && before.look !== look) bottom += look.gap ?? 0;
    if (look.numbered) count += 1;
    lines.push({ text: look.numbered ? `${count}. ${line}` : line, look, index, y: bottom + look.height / 2 });
    bottom += look.height;
  });
  return { lines, height: bottom };
}
