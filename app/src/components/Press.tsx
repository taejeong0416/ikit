import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { PRESS } from './motion';
import { isStill } from './useStill';

const Shrinking = Animated.createAnimatedComponent(Pressable);
const IN = { duration: PRESS.inMs, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.Never };
const OUT = { duration: PRESS.outMs, easing: Easing.bezier(0.34, 1.56, 0.64, 1), reduceMotion: ReduceMotion.Never };

type Props = Omit<PressableProps, 'style' | 'onPressIn' | 'onPressOut'> & {
  // card는 카드와 목록 줄처럼 넓은 것
  card?: boolean;
  style?: StyleProp<ViewStyle>;
};

// 누르면 작아졌다가 돌아온다
export default function Press({ card = false, style, ...rest }: Props) {
  const scale = useSharedValue(1);
  const shrinking = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const to = (value: number, timing: typeof IN | typeof OUT) => {
    scale.value = isStill() ? value : withTiming(value, timing);
  };
  return (
    <Shrinking
      {...rest}
      style={[style, shrinking]}
      onPressIn={() => to(card ? PRESS.card : PRESS.button, IN)}
      onPressOut={() => to(1, OUT)}
    />
  );
}
