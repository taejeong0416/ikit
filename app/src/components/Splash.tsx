import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { space } from '../theme';
import { LARGE } from './Assistant';
import { BODY, LOGO, LOGO_BELOW, useHero } from './hero';
import { useStill } from './useStill';

// 앱이 뜬 뒤의 시각(밀리초)
const LOGO_AT = 260;
const HOP_AT = 320;
const HOPS_MS = 900;
const LEAVE_AT = 1300;
const MOVE_MS = 420;
// 비서가 거의 다 올라왔을 때 홈을 그린다. 로그인 화면은 로고가 겹쳐 보여서 다 멈춘 뒤에 그린다
const ENTER_AT = LEAVE_AT + 260;
const STAY_AT = LEAVE_AT + MOVE_MS;
// 다음 화면의 비서가 나타나는 동안 스플래시의 비서가 흐려진다
const FADE_MS = 260;

const POP = Easing.bezier(0.34, 1.56, 0.64, 1);
const MOVE = Easing.bezier(0.65, 0, 0.2, 1);
const HOP = 28;

const run = (ms: number, easing: typeof POP | typeof Easing.linear) => ({ duration: ms, easing, reduceMotion: ReduceMotion.Never });

// stay면 비서와 로고가 함께 로그인 화면의 자리로 간다
type Props = { stay: boolean; entered: boolean; onEnter: () => void; onDone: () => void };

// onEnter에서 다음 화면을 그리고 onDone에서 이 화면을 치운다. 켜자마자는 Skia가 늦게 준비돼 비서를 그림 한 장으로 움직인다
export default function Splash({ stay, entered, onEnter, onDone }: Props) {
  const { height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const hero = useHero();
  const still = useStill();
  const shown = useSharedValue(0);
  const logo = useSharedValue(0);
  const hops = useSharedValue(0);
  const moved = useSharedValue(0);
  const gone = useSharedValue(0);

  const skip = () => {
    onEnter();
    onDone();
  };
  useEffect(() => {
    if (still) {
      skip();
      return;
    }
    shown.value = withTiming(1, run(280, POP));
    logo.value = withDelay(LOGO_AT, withTiming(1, run(300, POP)), ReduceMotion.Never);
    hops.value = withDelay(HOP_AT, withTiming(2, run(HOPS_MS, Easing.linear)), ReduceMotion.Never);
    moved.value = withDelay(LEAVE_AT, withTiming(1, run(MOVE_MS, MOVE)), ReduceMotion.Never);
    const timer = setTimeout(onEnter, stay ? STAY_AT : ENTER_AT);
    return () => clearTimeout(timer);
  }, [still]);
  useEffect(() => {
    if (!entered) return;
    gone.value = withTiming(1, run(FADE_MS, Easing.linear));
    const timer = setTimeout(onDone, FADE_MS + 40);
    return () => clearTimeout(timer);
  }, [entered]);

  // 다음 화면에서 비서가 놓이는 자리의 가운데
  const next = stay ? hero.middle : top + space.sm + LARGE.height / 2;
  const middle = height * 0.38;
  const small = stay ? hero.scale : LARGE.height / BODY.height;
  const body = useAnimatedStyle(() => ({
    opacity: Math.min(1, shown.value * 2) * (1 - gone.value),
    transform: [
      { translateY: (middle - next) * (1 - moved.value) },
      { scale: (0.6 + 0.4 * shown.value) * (1 + (small - 1) * moved.value) },
    ],
  }));
  const hop = useAnimatedStyle(() => {
    const at = hops.value % 1;
    const lift = 4 * at * (1 - at);
    // 처음과 끝은 원래 모양으로 잇는다
    const edge = Math.min(1, hops.value * 6, (2 - hops.value) * 6);
    const stretch = 0.12 * (lift - 0.5) * edge;
    return { transform: [{ translateY: -HOP * lift }, { scaleX: 1 - stretch }, { scaleY: 1 + stretch }] };
  });
  const sticker = useAnimatedStyle(() => ({
    opacity: Math.min(1, logo.value * 2) * (stay ? 1 - gone.value : Math.max(0, 1 - moved.value * 4)),
    transform: [
      { translateY: stay ? (next + LOGO_BELOW * small - middle - LOGO_BELOW) * moved.value : 0 },
      { scale: (0.7 + 0.3 * logo.value) * (stay ? 1 + (small - 1) * moved.value : 1) },
      { rotate: `${-6 * (1 - logo.value)}deg` },
    ],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={entered ? 'none' : 'auto'}>
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="바로 시작하기" />
      <Animated.View style={[styles.logo, { top: middle + LOGO_BELOW - LOGO / 2 }, sticker]} pointerEvents="none">
        <Image source={require('../../assets/splash-icon.png')} style={styles.picture} fadeDuration={0} />
      </Animated.View>
      <Animated.View style={[styles.body, { top: next - BODY.height / 2 }, body]} pointerEvents="none">
        <Animated.Image source={require('../../assets/assistant/happy.png')} style={[styles.assistant, hop]} fadeDuration={0} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { position: 'absolute', alignSelf: 'center' },
  assistant: { ...BODY, resizeMode: 'contain', transformOrigin: 'bottom' },
  logo: { position: 'absolute', alignSelf: 'center' },
  picture: { width: LOGO, height: LOGO },
});
