export type FontKey = 'pretendard' | 'wanted' | 'blackHan' | 'bagel' | 'doHyeon' | 'jua' | 'pen' | 'gaegu' | 'batang';

export const DEFAULT_FONT: FontKey = 'pretendard';

// 모두 앱에 넣을 수 있는 OFL 글꼴. family는 Skia와 화면 글자가 함께 쓰는 이름이고,
// grow는 같은 크기에서 작아 보이는 글꼴을 키우는 배율
type TextFont = { key: FontKey; label: string; family: string; grow?: number; module: number };
export const TEXT_FONTS: TextFont[] = [
  {
    key: 'pretendard',
    label: '기본',
    family: 'Pretendard-Bold',
    module: require('../../assets/fonts/Pretendard-Bold.otf'),
  },
  {
    key: 'wanted',
    label: '원티드',
    family: 'WantedSans-Bold',
    module: require('../../assets/fonts/WantedSans-Bold.otf'),
  },
  {
    key: 'blackHan',
    label: '굵은 제목',
    family: 'BlackHanSans',
    module: require('@expo-google-fonts/black-han-sans/400Regular/BlackHanSans_400Regular.ttf'),
  },
  {
    key: 'bagel',
    label: '베이글',
    family: 'BagelFatOne',
    module: require('@expo-google-fonts/bagel-fat-one/400Regular/BagelFatOne_400Regular.ttf'),
  },
  {
    key: 'doHyeon',
    label: '도현',
    family: 'DoHyeon',
    module: require('@expo-google-fonts/do-hyeon/400Regular/DoHyeon_400Regular.ttf'),
  },
  {
    key: 'jua',
    label: '주아',
    family: 'Jua',
    module: require('@expo-google-fonts/jua/400Regular/Jua_400Regular.ttf'),
  },
  {
    key: 'pen',
    label: '손글씨',
    family: 'NanumPen',
    grow: 1.3,
    module: require('@expo-google-fonts/nanum-pen-script/400Regular/NanumPenScript_400Regular.ttf'),
  },
  {
    key: 'gaegu',
    label: '개구',
    family: 'Gaegu-Bold',
    module: require('@expo-google-fonts/gaegu/700Bold/Gaegu_700Bold.ttf'),
  },
  {
    key: 'batang',
    label: '바탕',
    family: 'GowunBatang',
    module: require('@expo-google-fonts/gowun-batang/400Regular/GowunBatang_400Regular.ttf'),
  },
];

export const fontOf = (key: FontKey) => TEXT_FONTS.find((font) => font.key === key)!;

export const TEXT_COLORS: { value: string; label: string }[] = [
  { value: '#FFFFFF', label: '흰색' },
  { value: '#111111', label: '검정' },
  { value: '#FFE14D', label: '노랑' },
  { value: '#FF8A3D', label: '주황' },
  { value: '#FF4D5E', label: '빨강' },
  { value: '#FF8FC7', label: '분홍' },
  { value: '#8A3FFC', label: '보라' },
  { value: '#3D8BFF', label: '파랑' },
  { value: '#2FC48D', label: '초록' },
  { value: '#F3E6CF', label: '크림' },
];

// 이 색을 바탕으로 깔았을 때 읽히는 글자색
export function contrastOf(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 150 ? '#111111' : '#FFFFFF';
}
