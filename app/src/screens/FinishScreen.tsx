import { useEffect, useRef, useState } from 'react';
import { Image, PixelRatio, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Canvas, Image as Frame } from 'react-native-skia';
import { useVideoPlayer } from '@azzapp/react-native-skia-video';

import Assistant from '../components/Assistant';
import Button from '../components/Button';
import { kit } from '../components/kit';
import { EASE_OUT, Rise } from '../components/Rise';
import { useAwake, useStill } from '../components/useStill';
import { filmSize } from '../editor/geometry';
import { colors, hand, space } from '../theme';

const SETTLE = { duration: 700, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };
const SETTLE_SCALE = 1.08;
const LATE_MS = 420;
// 캐릭터가 영상 밖으로 나가는 길이
const OUTSIDE = { right: 54, bottom: 20 };

type FilmProps = { path: string; width: number; height: number };

function Film({ path, width, height }: FilmProps) {
  const awake = useAwake();
  const { currentFrame, player } = useVideoPlayer({
    uri: 'file://' + path,
    maxLongSide: Math.round(PixelRatio.getPixelSizeForLayoutSize(Math.max(width, height))),
    isLooping: true,
    volume: 0,
    onError: (error) => console.warn('완성한 영상 재생 실패', error),
  });
  useEffect(() => {
    if (awake) player?.play();
    else player?.pause();
  }, [player, awake]);
  const image = useDerivedValue(() => currentFrame.value?.image ?? null);
  return (
    <Canvas style={StyleSheet.absoluteFill}>
      <Frame image={image} x={0} y={0} width={width} height={height} fit="cover" />
    </Canvas>
  );
}

type Props = {
  path: string;
  // 영상이 나오기 전에 보여 줄 그림
  cover: string;
  // 가로를 세로로 나눈 값
  aspect: number;
  onNext: () => void;
};

// 갤러리에 저장한 뒤 완성한 영상을 보여 주는 화면
export default function FinishScreen({ path, cover, aspect, onNext }: Props) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const film = filmSize(aspect, window);
  const still = useStill();
  const [late, setLate] = useState(still);
  // 플레이어를 만드는 동안 화면이 멈칫해서 영상이 자리를 잡은 뒤에 만든다
  const [playing, setPlaying] = useState(false);
  const settled = useSharedValue(still ? 1 : 0);
  const begun = useRef(still);
  // 표지를 다 읽었을 때, 늦어도 캐릭터가 나올 때 들어온다
  const settle = () => {
    if (begun.current) return;
    begun.current = true;
    settled.value = withTiming(1, SETTLE);
  };
  useEffect(() => {
    if (still) return;
    const appear = () => {
      settle();
      setLate(true);
    };
    const timers = [setTimeout(appear, LATE_MS), setTimeout(() => setPlaying(true), SETTLE.duration)];
    return () => timers.forEach(clearTimeout);
  }, []);
  const entering = useAnimatedStyle(() => ({
    opacity: settled.value,
    transform: [{ scale: SETTLE_SCALE + (1 - SETTLE_SCALE) * settled.value }],
  }));

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={[styles.stage, film]}>
          <Animated.View style={[styles.film, entering]} accessible accessibilityRole="image" accessibilityLabel="완성한 영상">
            <Image
              source={{ uri: cover }}
              style={StyleSheet.absoluteFill}
              resizeMethod="resize"
              fadeDuration={0}
              onLoadEnd={settle}
            />
            {playing && !still && <Film path={path} {...film} />}
          </Animated.View>
          {/* 나온 뒤에 폴짝거리게 늦게 그린다 */}
          {late && (
            <Rise style={[styles.assistant, { right: -Math.min(OUTSIDE.right, (window.width - film.width) / 2 - space.sm) }]}>
              <Assistant mood="happy" />
            </Rise>
          )}
        </View>
        <Rise delay={LATE_MS}>
          <Text style={[kit.headline, styles.center]} accessibilityRole="header">
            릴스를 완성했어요
          </Text>
        </Rise>
        <Rise delay={LATE_MS}>
          <Text style={[kit.sub, styles.center]}>갤러리에 저장해 뒀어요.</Text>
        </Rise>
      </ScrollView>
      <Rise delay={LATE_MS} style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>
        <Button label="올릴 준비하기" onPress={onNext} />
      </Rise>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.page, paddingVertical: space.lg },
  stage: { marginBottom: space.xl + space.sm },
  film: { width: '100%', height: '100%', overflow: 'hidden', ...hand.card, backgroundColor: colors.raised },
  assistant: { position: 'absolute', bottom: -OUTSIDE.bottom },
  center: { textAlign: 'center' },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md },
});
