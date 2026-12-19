export const colors = {
  bg: '#0A0A0A',
  surface: '#151515',
  raised: '#1E1E1E',
  line: '#3A3A3A',
  text: '#F5F5F5',
  sub: '#ABABAB',
  accent: '#8A3FFC',
  onAccent: '#FFFFFF',
  overlay: 'rgba(0, 0, 0, 0.6)',
  sample: '#6B6B6B',
  lightBg: '#FFFFFF',
  lightText: '#141414',
} as const;

export const fonts = {
  regular: 'Pretendard-Regular',
  semibold: 'Pretendard-SemiBold',
  bold: 'Pretendard-Bold',
} as const;

export const fontSize = { small: 13, body: 15, large: 17, title: 20 } as const;

// 4의 배수
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

export const radius = { sm: 8, md: 12 } as const;

export const size = { hit: 48, topBar: 52, playbar: 48, toolRow: 68 } as const;

export const disabledOpacity = 0.4;

// 누를 수 있는 영역 가로, 세로 48dp 이상
export const hitArea = {
  minWidth: size.hit,
  minHeight: size.hit,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
