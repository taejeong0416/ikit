import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Image, View } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, type FrameInfo } from 'react-native-reanimated';
import { Canvas, FilterMode, Group, ImageShader, MipmapMode, Rect, Shader, Skia, useImage } from 'react-native-skia';

import type { Mood } from '../data/dialogs';
import { poseFrom, REST } from './assistantMotion';
import { PAD, PICTURE, SKSL, STAGE } from './assistantShader';

const PICTURES: Record<Mood, number> = {
  smile: require('../../assets/assistant/smile.png'),
  write: require('../../assets/assistant/write.png'),
  think: require('../../assets/assistant/think.png'),
  idea: require('../../assets/assistant/idea.png'),
  happy: require('../../assets/assistant/happy.png'),
  worry: require('../../assets/assistant/worry.png'),
  sleep: require('../../assets/assistant/sleep.png'),
};
const LABEL = '비서 캐릭터';
const FACE = { width: 40, height: 34 };
const SMALL = { width: 80, height: 68 };
const LARGE = { width: 112, height: 95 };

const effect = Skia.RuntimeEffect.Make(SKSL)!;
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.Linear };
// Canvas에 첫 그림이 나올 때까지 멈춘 그림을 함께 보여 주는 시간(초)
const LEAD = 0.1;

// 앱을 켜 둔 채 설정을 바꿔도 따라간다
function useStill() {
  const [still, setStill] = useState(useReducedMotion());
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => subscription.remove();
  }, []);
  return still;
}

function useAwake() {
  const [awake, setAwake] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAwake(state !== 'background'));
    return () => subscription.remove();
  }, []);
  return awake;
}

type BodyProps = { mood: Mood; asking: boolean; box: typeof SMALL | typeof LARGE };

function Moving({ mood, asking, box }: BodyProps) {
  const picture = useImage(PICTURES[mood]);
  const lids = useImage(PICTURES.sleep);
  const ready = picture !== null && lids !== null;
  const awake = useAwake();
  const time = useSharedValue(-LEAD);
  const pose = useSharedValue(REST);
  const from = useSharedValue(REST);
  const acting = useSharedValue('');
  const act = `${mood} ${asking}`;

  const move = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      if (acting.value !== act) {
        acting.value = act;
        from.value = pose.value;
        time.value = Math.min(0, time.value);
      }
      time.value += (timeSincePreviousFrame ?? 0) / 1000;
      pose.value = poseFrom(from.value, mood, asking, Math.max(0, time.value));
    },
    [act, mood, asking, acting, from, pose, time],
  );
  const { setActive } = useFrameCallback(move, false);
  useEffect(() => setActive(ready && awake), [setActive, ready, awake]);
  const still = useAnimatedStyle(() => ({ opacity: ready && time.value >= 0 ? 0 : 1 }));

  const scale = box.height / PICTURE.height;
  const stage = {
    position: 'absolute',
    left: (box.width - STAGE.width * scale) / 2,
    top: -PAD.top * scale,
    width: STAGE.width * scale,
    height: STAGE.height * scale,
  } as const;
  return (
    <View style={box} accessible accessibilityRole="image" accessibilityLabel={LABEL}>
      <Animated.Image source={PICTURES[mood]} style={[box, still]} resizeMode="contain" fadeDuration={0} />
      {ready && (
        <Canvas style={stage} pointerEvents="none">
          <Group transform={[{ scale }]}>
            <Rect x={0} y={0} width={STAGE.width} height={STAGE.height}>
              <Shader source={effect} uniforms={pose}>
                <ImageShader image={picture} sampling={SAMPLING} />
                <ImageShader image={lids} sampling={SAMPLING} />
              </Shader>
            </Rect>
          </Group>
        </Canvas>
      )}
    </View>
  );
}

function Body({ mood, asking, box }: BodyProps) {
  const still = useStill();
  if (!still) return <Moving mood={mood} asking={asking} box={box} />;
  return <Image source={PICTURES[mood]} style={box} resizeMode="contain" fadeDuration={0} accessible accessibilityLabel={LABEL} />;
}

type Props = { mood: Mood; small?: boolean; face?: boolean; asking?: boolean };

// face는 말풍선 옆에 붙이는 움직이지 않는 얼굴이다. asking이면 몸을 기울이고 답을 기다린다
export default function Assistant({ mood, small = false, face = false, asking = false }: Props) {
  if (face) return <Image source={PICTURES[mood]} style={FACE} resizeMode="contain" fadeDuration={0} accessible={false} />;
  return <Body mood={mood} asking={asking} box={small ? SMALL : LARGE} />;
}
