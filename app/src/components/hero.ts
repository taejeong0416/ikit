import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { size, space } from '../theme';

// 스플래시와 로그인 화면이 함께 쓰는 비서와 로고의 크기
export const BODY = { width: 212, height: 180 };
export const LOGO = 300;
// 비서의 가운데에서 로고 그림의 가운데까지
export const LOGO_BELOW = 180;
// 비서의 머리 위에서 로고 글자 아래까지
const TALL = BODY.height / 2 + LOGO_BELOW + LOGO * 0.25;
const WORDS = 120;
const MAX = 0.85;
const MIN = 0.35;

export const LOGIN_BOTTOM = space.xl;
const BUTTONS = size.cta * 3 + space.md * 2 + LOGIN_BOTTOM;

type Screen = { height: number; fontScale: number; top: number; bottom: number };

// 로그인 화면에서 비서의 가운데 높이와 줄인 비율. 문구와 버튼을 뺀 자리에 맞춘다
export function heroIn({ height, fontScale, top, bottom }: Screen) {
  const room = height - top - bottom - BUTTONS - WORDS * fontScale - space.xl * 2;
  const scale = Math.max(MIN, Math.min(MAX, room / TALL));
  const spare = Math.max(0, room - TALL * scale);
  return { scale, middle: top + space.sm + spare / 2 + (BODY.height / 2) * scale };
}

export function useHero() {
  const { height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return heroIn({ height, fontScale, top, bottom });
}
