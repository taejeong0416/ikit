// 100x100 칸에 그린 도형. weight가 있으면 선으로, 없으면 채워서 그린다
export const STICKER_GROUPS = ['화살표', '두르기', '도형', '기호'] as const;
export type Sticker = {
  name: string;
  label: string;
  group: (typeof STICKER_GROUPS)[number];
  tags: string[];
  path: string;
  weight?: number;
};

const n = (value: number) => value.toFixed(1);

// 손으로 오린 딱지. 뾰족한 끝의 길이를 조금씩 다르게 한다
const burst = (() => {
  const reach = [47, 44, 48, 43, 46, 48, 44, 47, 43, 48, 45, 46, 44, 48];
  const points = reach.flatMap((r, i) => {
    const tip = (i * 2 * Math.PI) / reach.length;
    const dip = tip + Math.PI / reach.length;
    return [
      [50 + r * Math.sin(tip), 50 - r * Math.cos(tip)],
      [50 + (r - 13) * Math.sin(dip), 50 - (r - 13) * Math.cos(dip)],
    ];
  });
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(x)} ${n(y)}`).join(' ') + ' Z';
})();

// 네 갈래로 뻗은 반짝임
const twinkle = (cx: number, cy: number, r: number) => {
  const a = r * 0.09;
  const b = r * 0.35;
  return [
    `M${n(cx)} ${n(cy - r)}`,
    `C${n(cx + a)} ${n(cy - b)} ${n(cx + b)} ${n(cy - a)} ${n(cx + r)} ${n(cy)}`,
    `C${n(cx + b)} ${n(cy + a)} ${n(cx + a)} ${n(cy + b)} ${n(cx)} ${n(cy + r)}`,
    `C${n(cx - a)} ${n(cy + b)} ${n(cx - b)} ${n(cy + a)} ${n(cx - r)} ${n(cy)}`,
    `C${n(cx - b)} ${n(cy - a)} ${n(cx - a)} ${n(cy - b)} ${n(cx)} ${n(cy - r)} Z`,
  ].join(' ');
};

const circle = (cx: number, cy: number, r: number) =>
  `M${n(cx - r)} ${n(cy)} A${r} ${r} 0 1 0 ${n(cx + r)} ${n(cy)} A${r} ${r} 0 1 0 ${n(cx - r)} ${n(cy)} Z`;

// 바깥에서 안으로 세 바퀴 감기는 선
const swirl = Array.from({ length: 73 }, (_, i) => {
  const turn = i / 24;
  const r = 44 - turn * 13;
  const angle = turn * 2 * Math.PI;
  return `${i === 0 ? 'M' : 'L'}${n(50 + r * Math.cos(angle))} ${n(50 + r * Math.sin(angle))}`;
}).join(' ');

const flower = Array.from({ length: 5 }, (_, i) => {
  const angle = (i * 2 * Math.PI) / 5;
  return circle(50 + 25 * Math.sin(angle), 52 - 25 * Math.cos(angle), 21);
})
  .concat(circle(50, 52, 14))
  .join(' ');

export const STICKERS: Sticker[] = [
  {
    name: 'arrow',
    label: '화살표',
    group: '화살표',
    tags: ['가리키기', '여기'],
    path: 'M12 26 C22 68 52 82 84 62 M62 52 L87 60 L76 84',
    weight: 9,
  },
  {
    name: 'curl',
    label: '꼬인 화살표',
    group: '화살표',
    tags: ['가리키기', '여기', '고리'],
    path: 'M8 18 C30 12 54 20 52 40 C50 56 30 56 32 42 C34 28 62 32 74 52 C80 62 84 72 86 84 M70 76 L87 86 L93 66',
    weight: 7,
  },
  {
    name: 'down',
    label: '아래 화살표',
    group: '화살표',
    tags: ['가리키기', '아래', '링크'],
    path: 'M48 8 C44 34 54 58 50 86 M28 64 C38 72 44 80 50 88 C56 78 64 70 74 62',
    weight: 9,
  },
  {
    name: 'ring',
    label: '동그라미',
    group: '두르기',
    tags: ['원', '강조'],
    path: 'M70 14 C30 4 6 26 8 52 C10 84 52 96 78 80 C102 64 96 22 56 12',
    weight: 6,
  },
  {
    name: 'scribble',
    label: '낙서 동그라미',
    group: '두르기',
    tags: ['원', '강조', '손글씨'],
    path: 'M62 12 C28 6 6 28 10 54 C14 80 50 92 78 78 C98 64 96 28 66 16 C40 8 18 24 16 48 C14 70 40 86 70 80',
    weight: 5,
  },
  {
    name: 'box',
    label: '네모',
    group: '두르기',
    tags: ['사각형', '테두리', '상자'],
    path: 'M10 16 C38 12 66 14 92 13 C90 40 92 64 89 86 C62 88 36 86 9 88 C11 62 8 38 13 9',
    weight: 6,
  },
  {
    name: 'corners',
    label: '모서리',
    group: '두르기',
    tags: ['괄호', '테두리', '프레임'],
    path: 'M8 34 C8 24 9 16 11 9 C20 9 29 9 38 8 M62 9 C71 9 80 9 91 10 C91 20 92 28 92 38 M92 64 C91 74 92 82 90 91 C80 91 71 92 62 91 M38 92 C28 91 19 92 9 90 C9 81 8 72 8 63',
    weight: 7,
  },
  {
    name: 'underline',
    label: '밑줄',
    group: '두르기',
    tags: ['강조', '줄'],
    path: 'M6 48 C30 38 66 38 94 45 M20 64 C40 57 62 57 82 61',
    weight: 8,
  },
  {
    name: 'wave',
    label: '물결선',
    group: '두르기',
    tags: ['밑줄', '물결'],
    path: 'M5 50 C14 36 22 36 30 50 C38 64 46 64 54 50 C62 36 70 36 78 50 C86 64 92 62 96 52',
    weight: 8,
  },
  {
    name: 'zigzag',
    label: '지그재그',
    group: '두르기',
    tags: ['밑줄', '번개'],
    path: 'M5 58 L18 40 L31 61 L44 40 L57 61 L70 41 L83 60 L95 43',
    weight: 7,
  },
  {
    name: 'heart',
    label: '하트',
    group: '도형',
    tags: ['사랑', '좋아요'],
    path: 'M50 90 C20 68 6 50 6 33 C6 19 17 10 29 10 C38 10 46 15 50 23 C54 15 62 10 71 10 C83 10 94 19 94 33 C94 50 80 68 50 90 Z',
  },
  {
    name: 'star',
    label: '별',
    group: '도형',
    tags: ['평점', '최고'],
    path: 'M50 6 L62 37 L95 39 L69 60 L78 92 L50 74 L22 92 L31 60 L5 39 L38 37 Z',
  },
  {
    name: 'sparkle',
    label: '반짝임',
    group: '도형',
    tags: ['빛', '새것'],
    path: 'M50 4 C54 34 66 46 96 50 C66 54 54 66 50 96 C46 66 34 54 4 50 C34 46 46 34 50 4 Z',
  },
  {
    name: 'twinkle',
    label: '반짝이 셋',
    group: '도형',
    tags: ['빛', '반짝반짝', '새것'],
    path: [twinkle(38, 56, 34), twinkle(80, 22, 16), twinkle(82, 78, 11)].join(' '),
  },
  { name: 'burst', label: '딱지', group: '도형', tags: ['할인', '세일', '특가', '가격'], path: burst },
  { name: 'flower', label: '꽃', group: '도형', tags: ['봄', '예쁨'], path: flower },
  {
    name: 'crown',
    label: '왕관',
    group: '도형',
    tags: ['1등', '최고', '베스트'],
    path: 'M15 74 L9 28 L32 50 L50 17 L68 50 L91 28 L85 74 Z M16 88 C38 84 62 84 84 88',
    weight: 7,
  },
  {
    name: 'bubble',
    label: '말풍선',
    group: '기호',
    tags: ['대사', '말'],
    path: 'M20 10 H80 A14 14 0 0 1 94 24 V58 A14 14 0 0 1 80 72 H48 L28 92 V72 H20 A14 14 0 0 1 6 58 V24 A14 14 0 0 1 20 10 Z',
  },
  {
    name: 'cloud',
    label: '생각 풍선',
    group: '기호',
    tags: ['말풍선', '생각', '속마음'],
    path: `M26 64 C10 64 6 46 19 40 C15 22 35 12 47 22 C55 8 79 10 81 28 C97 30 99 52 85 59 C85 72 67 76 59 67 C51 77 32 76 26 64 Z ${circle(24, 81, 7)} ${circle(11, 93, 4.5)}`,
  },
  {
    name: 'exclaim',
    label: '느낌표',
    group: '기호',
    tags: ['주의', '놀람', '중요'],
    path: 'M50 10 C49 30 51 48 50 64 M50 85 L50 86',
    weight: 14,
  },
  {
    name: 'question',
    label: '물음표',
    group: '기호',
    tags: ['질문', '궁금'],
    path: 'M30 30 C30 15 43 9 54 10 C68 12 74 24 70 34 C66 44 52 46 50 58 L50 64 M50 85 L50 86',
    weight: 12,
  },
  { name: 'check', label: '체크', group: '기호', tags: ['완료', '정답', '확인'], path: 'M12 54 L40 82 L90 20', weight: 13 },
  {
    name: 'cross',
    label: '엑스',
    group: '기호',
    tags: ['틀림', '금지', '오답'],
    path: 'M20 20 L80 80 M80 20 L20 80',
    weight: 13,
  },
  {
    name: 'lines',
    label: '강조선',
    group: '기호',
    tags: ['놀람', '효과선'],
    path: 'M50 12 V44 M14 28 L34 54 M86 28 L66 54',
    weight: 9,
  },
  { name: 'swirl', label: '소용돌이', group: '기호', tags: ['어지러움', '혼란'], path: swirl, weight: 6 },
];

export const stickerOf = (name: string) => STICKERS.find((sticker) => sticker.name === name)!;

export type Emoji = { text: string; label: string; group: '이모지'; tags?: string[] };

const emoji = (text: string, label: string, ...tags: string[]): Emoji => ({ text, label, group: '이모지', tags });

export const EMOJIS: Emoji[] = [
  emoji('😀', '웃음', '기쁨', '행복'),
  emoji('😂', '눈물 나게 웃음', '웃김', 'ㅋㅋ'),
  emoji('😍', '하트 눈', '반함', '좋아'),
  emoji('🥹', '감동', '울컥', '귀여움'),
  emoji('😎', '선글라스', '멋짐', '여름'),
  emoji('🤔', '생각', '고민', '궁금'),
  emoji('😱', '놀람', '충격', '공포'),
  emoji('😭', '울음', '슬픔', '감동'),
  emoji('🥰', '사랑', '하트', '행복'),
  emoji('😴', '잠', '피곤', '졸림'),
  emoji('🤩', '반짝 눈', '신남', '최고'),
  emoji('🫣', '부끄러움', '몰래', '민망'),
  emoji('😋', '맛있음', '냠냠', '먹방'),
  emoji('🤤', '침', '맛있음', '먹고 싶음'),
  emoji('🥳', '축하', '파티', '생일'),
  emoji('🙄', '어이없음', '황당'),
  emoji('👀', '눈', '보기', '주목'),
  emoji('👍', '좋아요', '최고', '추천'),
  emoji('👏', '박수', '칭찬', '축하'),
  emoji('🙌', '만세', '신남', '축하'),
  emoji('🙏', '부탁', '감사', '기도'),
  emoji('💪', '힘', '운동', '파이팅'),
  emoji('👇', '아래', '가리키기', '링크'),
  emoji('👉', '오른쪽', '가리키기'),
  emoji('✌️', '브이', '사진', '평화'),
  emoji('🫶', '손하트', '사랑', '감사'),
  emoji('❤️', '빨간 하트', '사랑', '좋아요'),
  emoji('🔥', '불', '인기', '핫함'),
  emoji('✨', '반짝', '새것', '깨끗'),
  emoji('⭐', '별', '평점', '최고'),
  emoji('🎉', '폭죽', '축하', '이벤트'),
  emoji('💯', '백 점', '완벽', '최고'),
  emoji('✅', '체크', '완료', '확인'),
  emoji('❌', '엑스', '금지', '틀림'),
  emoji('❗', '느낌표', '주의', '중요'),
  emoji('❓', '물음표', '질문', '궁금'),
  emoji('💡', '전구', '꿀팁', '아이디어'),
  emoji('📌', '압정', '고정', '중요'),
  emoji('📍', '위치', '장소', '지도'),
  emoji('💬', '말풍선', '댓글', '대화'),
  emoji('🆕', '새것', '신상', 'NEW'),
  emoji('⏰', '시계', '알람', '시간'),
  emoji('💸', '돈', '지출', '할인'),
  emoji('🛒', '장바구니', '쇼핑', '구매'),
  emoji('🛍️', '쇼핑백', '쇼핑', '하울'),
  emoji('🎁', '선물', '이벤트', '증정'),
  emoji('🎀', '리본', '선물', '귀여움'),
  emoji('💄', '립스틱', '화장', '뷰티'),
  emoji('☕', '커피', '카페', '음료'),
  emoji('🍽️', '접시', '식사', '맛집'),
  emoji('🍰', '케이크', '디저트', '카페'),
  emoji('🍜', '라면', '국수', '맛집'),
  emoji('🌸', '벚꽃', '봄', '꽃'),
  emoji('🌈', '무지개', '희망'),
  emoji('☀️', '해', '여름', '날씨'),
  emoji('🌙', '달', '밤', '날씨'),
  emoji('✈️', '비행기', '여행'),
  emoji('🏠', '집', '일상', '인테리어'),
  emoji('📷', '카메라', '사진'),
  emoji('🎵', '음표', '음악', '노래'),
];
