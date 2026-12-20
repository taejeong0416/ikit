export const colors = {
  bg: '#0A0A0A',
  surface: '#151515',
  raised: '#1E1E1E',
  high: '#2A2A2A',
  line: '#3A3A3A',
  hairline: '#262626',
  text: '#F5F5F5',
  sub: '#ABABAB',
  accent: '#8A3FFC',
  onAccent: '#FFFFFF',
  warn: '#F5B544',
  overlay: 'rgba(0, 0, 0, 0.6)',
  sample: '#6B6B6B',
} as const;

export const fonts = {
  regular: 'Pretendard-Regular',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
  heading: 'WantedSans-Bold',
} as const;

export const fontSize = { small: 13, body: 15, large: 17, title: 20, hero: 24, display: 29, number: 40 } as const;

// 4의 배수
export const space = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24 } as const;

export const radius = { sm: 12, md: 20, lg: 24, full: 999 } as const;

export const size = { hit: 48, topBar: 60, playbar: 48, toolRow: 84, cta: 52, tabBar: 56 } as const;

export const disabledOpacity = 0.4;

// 누를 수 있는 영역 가로, 세로 48dp 이상
export const hitArea = {
  minWidth: size.hit,
  minHeight: size.hit,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
