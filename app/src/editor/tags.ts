import type { LineLook, TitleDesign } from './titles';

// 제품 이름이나 짧은 말을 한 줄이나 두 줄로 붙이는 이름표. 제목과 같은 방식으로 그린다
export const TAG_GROUPS = ['제품', '짧은 말', '마무리', '광고'] as const;

const INK = '#17181A';
const WHITE = '#FFFFFF';
const plain = (size: number, color: string, more: Partial<LineLook> = {}): LineLook => ({
  font: 'pretendard600',
  size,
  color,
  height: size * 1.32,
  ...more,
});
// 밝은 장면에서도 읽히게 까는 옅은 그림자
const SHADE = { color: '#222222', width: 0.5, blur: 0.55 };
const glow = (color: string): LineLook => ({
  font: 'cormorant',
  size: 13,
  color: WHITE,
  height: 14,
  slant: -10,
  strokes: [
    { color, width: 3, blur: 1.5 },
    { color, width: 1.1, blur: 0.3 },
  ],
});

// 광고 표시는 릴스 위쪽에 덮이는 자리 바로 아래에, 제품 이름은 그 아래에 둔다
const TOP = { y: 0.25, toCut: true };
const WHOLE = { y: 0.16, whole: true };
const END = { y: 0.6 };

export const TAGS: TitleDesign[] = [
  {
    design: 'tagDark',
    label: '검은 바탕',
    group: '제품',
    tags: ['브랜드', '화장품', '메이크업', '겟레디윗미'],
    sample: '[ 브랜드 ]\n제품 이름 01호',
    looks: [plain(4.4, WHITE, { font: 'pretendard400' }), plain(4.9, WHITE)],
    box: { color: '#000000', opacity: 0.62, side: 3.2, edge: 1.5 },
    put: TOP,
  },
  {
    design: 'tagLime',
    label: '형광 바탕',
    group: '제품',
    tags: ['추천템', '올리브영', '매장'],
    sample: '제품 이름\n색상 이름',
    looks: [plain(5.8, '#111111', { stretch: 0.82 })],
    box: { color: '#E6FF2E', side: 2.2, edge: 1 },
    put: TOP,
  },
  {
    design: 'tagHand',
    label: '손글씨 두 줄',
    group: '제품',
    tags: ['틴트', '립', '색상 번호', '발색'],
    sample: '제품 이름 틴트\n02 색상 이름',
    looks: [
      plain(8.4, WHITE, { font: 'jua', height: 9.4, strokes: [{ color: '#3B2E2A', width: 1.1, blur: 0.4 }] }),
      plain(8.4, '#FFD3BC', { font: 'jua', height: 9.4, strokes: [{ color: '#3B2E2A', width: 1.1, blur: 0.4 }] }),
    ],
    put: TOP,
  },
  {
    design: 'tagSmall',
    label: '작은 글자',
    group: '제품',
    tags: ['영어', '깔끔', '착장', '옷'],
    sample: 'BRAND\nproduct name 02',
    looks: [
      plain(3.9, WHITE, { strokes: [SHADE] }),
      plain(3.9, WHITE, { font: 'pretendard400', strokes: [SHADE] }),
    ],
    put: TOP,
  },
  {
    design: 'tagPill',
    label: '둥근 바탕',
    group: '제품',
    tags: ['팔레트', '분홍', '발색'],
    sample: '제품 이름 15호',
    looks: [plain(4.8, WHITE)],
    box: { color: '#B4717E', side: 3.2, edge: 1.1, round: true },
    put: TOP,
  },
  {
    design: 'chip',
    label: '살구색 이름',
    group: '짧은 말',
    tags: ['발색', '색상', '비교'],
    sample: '색상 이름',
    looks: [plain(5, '#2A1A14', { stretch: 0.9 })],
    box: { color: '#FFC3A8', side: 1.9, edge: 0.9 },
  },
  {
    design: 'chipPen',
    label: '손글씨 이름',
    group: '짧은 말',
    tags: ['발색', '색상', '손글씨'],
    sample: '첫 번째 립',
    looks: [plain(9.4, WHITE, { font: 'pen', height: 10, strokes: [{ color: WHITE, width: 0.2 }] })],
    rotation: -4,
  },
  {
    design: 'before',
    label: '비포',
    group: '짧은 말',
    tags: ['전', 'before', '비교', '변신'],
    sample: 'before',
    looks: [glow('#FF3E9A')],
  },
  {
    design: 'after',
    label: '애프터',
    group: '짧은 말',
    tags: ['후', 'after', '비교', '변신'],
    sample: 'after',
    looks: [glow('#25D94A')],
  },
  {
    design: 'weekday',
    label: '영어 요일',
    group: '짧은 말',
    tags: ['월요일', '일주일', '출근룩', '코디'],
    sample: 'Monday',
    looks: [{ font: 'cormorant', size: 15, color: '#FFF3DC', height: 16, slant: -12, strokes: [{ ...SHADE, width: 0.7, blur: 0.8 }] }],
    put: { y: 0.6, toCut: true },
  },
  {
    design: 'dayColors',
    label: '요일과 색',
    group: '짧은 말',
    tags: ['월요일', '일주일', '착장', '코디'],
    sample: '월요일\nBrown + Blue',
    looks: [
      plain(4.8, WHITE, { strokes: [SHADE] }),
      plain(4.8, WHITE, { font: 'pretendard400', strokes: [SHADE] }),
    ],
    put: { y: 0.5, toCut: true },
  },
  {
    design: 'askComment',
    label: '댓글 부탁',
    group: '마무리',
    tags: ['댓글', '정보', '궁금'],
    sample: '제품 정보가 궁금하면\n댓글 남겨 주세요',
    looks: [
      plain(6.8, WHITE, {
        height: 9.4,
        strokes: [
          { color: '#E8408F', width: 2, blur: 0.35 },
          { color: '#E8408F', width: 1.4 },
        ],
      }),
    ],
    put: END,
  },
  {
    design: 'askSave',
    label: '저장 부탁',
    group: '마무리',
    tags: ['저장', '다시 보기'],
    sample: '저장해 두고\n필요할 때 꺼내 보세요',
    looks: [
      plain(10.4, WHITE, { stretch: 0.78, height: 12.6, strokes: [{ color: INK, width: 1.3 }] }),
      plain(5.4, '#111111', { stretch: 0.9, height: 8, gap: 1.4, back: { kind: 'block', color: '#FFF1A6', height: 8, padding: 2 } }),
    ],
    put: END,
  },
  {
    design: 'adMark',
    label: '광고',
    group: '광고',
    tags: ['협찬', '유료', '표시'],
    sample: '광고',
    looks: [plain(5, WHITE)],
    box: { color: '#000000', opacity: 0.62, side: 2, edge: 0.9 },
    put: { ...WHOLE, x: 0.9 },
  },
  {
    design: 'adGiven',
    label: '상품 협찬',
    group: '광고',
    tags: ['광고', '제품 제공', '표시'],
    sample: '상품 협찬',
    looks: [plain(5, '#111111')],
    box: { color: WHITE, opacity: 0.88, side: 2, edge: 0.9, round: true },
    put: { ...WHOLE, x: 0.85 },
  },
];
