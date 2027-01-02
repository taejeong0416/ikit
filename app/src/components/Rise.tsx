import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { piecesOf, RISE, riseDelay } from './motion';
import { isStill } from './useStill';

export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

const Opened = createContext<RefObject<boolean>>({ current: false });

// 새로 연 화면인지. 뒤로 가거나 탭을 옮겨 온 화면은 움직이지 않는다
export const Arrived = createContext(true);

// 화면 하나. 처음 그린 뒤에 생긴 덩어리는 움직이지 않는다
export function Entrance({ children }: { children: ReactNode }) {
  const opened = useRef(false);
  useEffect(() => {
    opened.current = true;
  }, []);
  return <Opened.Provider value={opened}>{children}</Opened.Provider>;
}

type Props = { order?: number; delay?: number; style?: StyleProp<ViewStyle>; children: ReactNode };

// 아래에서 올라오며 나타나는 덩어리
export function Rise({ order = 0, delay = riseDelay(order), style, children }: Props) {
  const opened = useContext(Opened);
  const arrived = useContext(Arrived);
  const [moves] = useState(() => arrived && !isStill() && !opened.current);
  const shown = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (!moves) return;
    const timing = { duration: RISE.ms, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
    shown.value = withDelay(delay, withTiming(1, timing), ReduceMotion.Never);
  }, []);
  const rising = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: (1 - shown.value) * RISE.shift }],
  }));
  return <Animated.View style={[style, rising]}>{children}</Animated.View>;
}

// 덩어리를 위에서부터 차례로 올린다
export const Rises = ({ children }: { children: ReactNode }) =>
  piecesOf(children).map(({ key, node }, i) => (
    <Rise key={key} order={i}>
      {node}
    </Rise>
  ));
