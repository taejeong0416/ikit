import { useCallback, useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

// 직접 편집과 채팅이 함께 쓰는 자리의 기본 높이
export const WORK_HEIGHT = 176;
const LEAST = 120;
// 채팅이 가장 커졌을 때 화면에서 차지하는 비율
const MOST = 0.38;
// 작은 화면에서도 영상, 재생 막대, 컷 카드에 남겨 두는 높이
const REST = 490;

export const chatHeight = (focus: 'talk' | 'video', needed: number, most: number) =>
  focus === 'video' ? WORK_HEIGHT : Math.min(most, Math.max(WORK_HEIGHT, needed));

// 대화를 읽을 때는 채팅을, 편집한 결과를 볼 때는 영상을 키운다
export function useChatSize(typing: boolean) {
  // 키보드가 열려 있으면 영상이 사라지지 않게 채팅을 키우지 않는다
  const { height: screen } = useWindowDimensions();
  const most = Math.max(WORK_HEIGHT, typing ? 0 : Math.min(screen * MOST, screen - REST));
  const still = useReducedMotion();
  const height = useSharedValue(WORK_HEIGHT);
  const state = useRef({ focus: 'talk' as 'talk' | 'video', needed: 0, dragged: false, from: 0 });

  const settle = useCallback(() => {
    const { focus, needed, dragged } = state.current;
    const to = dragged ? Math.min(most, height.get()) : chatHeight(focus, needed, most);
    height.set(still ? to : withTiming(to, { duration: 220 }));
  }, [most, still, height]);
  useEffect(settle, [settle]);

  const show = useCallback(
    (focus: 'talk' | 'video') => {
      state.current = { ...state.current, focus, dragged: false };
      settle();
    },
    [settle],
  );
  const need = useCallback(
    (needed: number) => {
      state.current.needed = needed;
      settle();
    },
    [settle],
  );
  const grab = () => {
    state.current.from = height.get();
  };
  // 위로 끌면 채팅이 커진다
  const drag = (dy: number) => {
    state.current.dragged = true;
    height.set(Math.min(most, Math.max(LEAST, state.current.from - dy)));
  };
  const style = useAnimatedStyle(() => ({ height: height.value }));
  return { style, show, need, grab, drag };
}
