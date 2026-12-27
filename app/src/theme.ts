export const colors = {
  bg: '#FFFFFF',
  surface: '#F4F4F5',
  raised: '#ECECEF',
  high: '#E4E4E7',
  line: '#D4D4D8',
  hairline: '#DEDEE2',
  text: '#111113',
  sub: '#606067',
  accent: '#7A2CF5',
  onAccent: '#FFFFFF',
  // 영상이나 어두운 막 위에 놓는 글자와 선
  onVideo: '#FFFFFF',
  warn: '#B45309',
  overlay: 'rgba(0, 0, 0, 0.6)',
  sample: '#6B6B6B',
} as const;

export const fonts = {
  regular: 'Pretendard-Regular',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
  heading: 'WantedSans-Bold',
  hand: 'NanumPen',
} as const;

export const fontSize = { small: 13, body: 15, large: 17, title: 20, hero: 24, display: 29, number: 40 } as const;

// 4의 배수
export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24 } as const;

export const radius = { sm: 12, md: 20, lg: 24, full: 999 } as const;

export const size = { hit: 48, topBar: 60, playbar: 48, toolRow: 84, cta: 52, tabBar: 56, tabIcon: 26, chat: 56 } as const;

export const disabledOpacity = 0.4;

// 누를 수 있는 영역 가로, 세로 48dp 이상
export const hitArea = {
  minWidth: size.hit,
  minHeight: size.hit,
  alignItems: 'center',
  justifyContent: 'center',
} as const;

// 손으로 그린 선처럼 네 귀퉁이가 조금씩 다른 모서리
const corners = (tl: number, tr: number, br: number, bl: number) => ({
  borderTopLeftRadius: tl,
  borderTopRightRadius: tr,
  borderBottomRightRadius: br,
  borderBottomLeftRadius: bl,
});
export const hand = {
  card: corners(22, 16, 24, 15),
  button: corners(20, 15, 21, 14),
  small: corners(14, 10, 15, 9),
} as const;
// 화면 위에 떠 있는 것의 그림자. elevation과 달리 뒤에 그리는 시트를 덮지 않는다
export const float = { boxShadow: '0 1px 3px rgba(0, 0, 0, 0.14), 0 6px 20px rgba(0, 0, 0, 0.2)' } as const;
export const outline = { borderWidth: 1.5, borderColor: colors.text } as const;
