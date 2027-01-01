import { memo, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Image as NativeImage, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Canvas, Image } from 'react-native-skia';
import {
  useVideoCompositionPlayer,
  type FrameDrawer,
  type VideoComposition,
} from '@azzapp/react-native-skia-video';

import type { Box, Point } from '../../editor/geometry';
import type { Place } from '../../editor/overlays';
import { colors, fonts, fontSize, hand, hitArea, radius, space } from '../../theme';
import ReelsFrame from './ReelsFrame';
import StageGestures, { type Grip } from './StageGestures';

export type ReelPlayerController = NonNullable<ReturnType<typeof useVideoCompositionPlayer>['player']>;

type ReelPlayerProps = {
  composition: VideoComposition | null;
  drawFrame: FrameDrawer;
  width: number;
  height: number;
  playerRef: RefObject<ReelPlayerController | null>;
  redrawRef: RefObject<(() => void) | null>;
  onReady: (composition: VideoComposition) => void;
  onError: (message: string) => void;
  onComplete: () => void;
};

// 불러온 횟수가 바뀌면 key로 다시 마운트되어 hook의 오류 표시가 지워진다
const ReelPlayer = memo(function ReelPlayer(props: ReelPlayerProps) {
  const { composition, drawFrame, width, height, playerRef, redrawRef } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  const onReadyToPlay = useCallback(() => {
    const current = latest.current;
    if (current.composition) current.onReady(current.composition);
  }, []);
  const onComplete = useCallback(() => latest.current.onComplete(), []);
  const onError = useCallback((error: unknown) => {
    latest.current.onError(error instanceof Error ? error.message : String(error));
  }, []);

  const { currentFrame, player, redraw } = useVideoCompositionPlayer({
    composition,
    drawFrame,
    width,
    height,
    drawMode: 'onDemand',
    onReadyToPlay,
    onComplete,
    onError,
  });

  useEffect(() => {
    playerRef.current = player;
    return () => {
      if (playerRef.current === player) playerRef.current = null;
    };
  }, [player, playerRef]);

  useEffect(() => {
    redrawRef.current = redraw;
    return () => {
      redrawRef.current = null;
    };
  }, [redraw, redrawRef]);

  return (
    <Canvas style={{ width, height }}>
      <Image image={currentFrame} x={0} y={0} width={width} height={height} />
    </Canvas>
  );
});

export type Neighbor = { scene: string; onPress: () => void };

type Props = {
  playerKey: string;
  composition: VideoComposition | null;
  drawFrame: FrameDrawer;
  // 화면 비율을 정하는 캔버스 크기
  canvas: { width: number; height: number };
  scene: string;
  // 자르는 동안과 플레이어를 준비하는 동안 지금 자리의 장면을 위에 덮는다
  coverScene: boolean;
  failed: boolean;
  playerRef: RefObject<ReelPlayerController | null>;
  redrawRef: RefObject<(() => void) | null>;
  onRetry: () => void;
  selected: Box | null;
  centered: { x: boolean; y: boolean } | null;
  // 릴스 버튼 자리를 보일 때 고른 것이 거기에 겹치는지
  reels: { under: boolean } | null;
  // 양옆에 조금 보이는 앞뒤 컷
  before?: Neighbor | null;
  after?: Neighbor | null;
  // 채팅 창이 가리는 높이와 그때 옆으로 옮길 거리
  covered: SharedValue<number>;
  shift: SharedValue<number>;
  onTap: (point: Point) => void;
  onGrab: (point: Point) => Grip | null;
  onMove: (place: Place) => void;
  onDrop: () => void;
  onReady: (composition: VideoComposition) => void;
  onError: (message: string) => void;
  onComplete: () => void;
};

export default function Preview({
  playerKey,
  composition,
  drawFrame,
  canvas,
  scene,
  coverScene,
  failed,
  playerRef,
  redrawRef,
  onRetry,
  selected,
  centered,
  reels,
  before,
  after,
  covered,
  shift,
  onTap,
  onGrab,
  onMove,
  onDrop,
  onReady,
  onError,
  onComplete,
}: Props) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const fitted = Math.min(
    area.width / canvas.width,
    (area.height - 2 * space.xs) / canvas.height,
  );
  const width = Math.max(0, Math.floor(canvas.width * fitted));
  const height = Math.max(0, Math.floor(canvas.height * fitted));

  // 미는 손가락을 조금 따라간다
  const slide = useSharedValue(0);
  // 영상을 다시 그리지 않고 남은 자리에 맞게 줄이기만 한다
  const scale = useDerivedValue(() =>
    height > 0 ? Math.min(1, Math.max(0, area.height - covered.value - 2 * space.xs) / height) : 1,
  );
  const placed = useAnimatedStyle(() => ({
    transform: [
      { translateX: slide.value + shift.value },
      { translateY: -covered.value / 2 },
      { scale: scale.value },
    ],
  }));

  const side = { width: width * SIDE_SCALE, height: height * SIDE_SCALE };
  const edge = (area.width + width) / 2 + SIDE_GAP;
  const neighbor = (near: Neighbor | null | undefined, label: string, place: { left: number } | { right: number }) =>
    near && (
      <Pressable style={[styles.side, side, place]} onPress={near.onPress} accessibilityRole="button" accessibilityLabel={label}>
        <NativeImage source={{ uri: near.scene }} style={side} resizeMode="cover" />
      </Pressable>
    );

  return (
    <View
      style={styles.area}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        // 숨겨져 크기가 0이 되어도 플레이어를 없애지 않는다
        if (w > 0 && h > 0) setArea({ width: w, height: h });
      }}
    >
      <Animated.View style={[styles.row, placed]}>
        {width > 0 && neighbor(before, '앞 컷으로 가기', { right: edge })}
        {width > 0 && neighbor(after, '뒤 컷으로 가기', { left: edge })}
        {width > 0 && (
          <View style={[styles.frame, { width, height }]}>
            <StageGestures
              width={width}
              height={height}
              canvasWidth={canvas.width}
              scale={scale}
              selected={selected}
              centered={centered}
              onTap={onTap}
              onGrab={onGrab}
              onMove={onMove}
              onDrop={onDrop}
              onSlide={(dx) => slide.set(dx === 0 ? withTiming(0, { duration: 160 }) : dx * SLIDE_RATE)}
              onSwipe={before || after ? (step) => (step < 0 ? before : after)?.onPress() : undefined}
            >
              <NativeImage source={{ uri: scene }} style={{ position: 'absolute', width, height }} resizeMode="cover" />
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <ReelPlayer
                  key={playerKey}
                  composition={composition}
                  drawFrame={drawFrame}
                  width={width}
                  height={height}
                  playerRef={playerRef}
                  redrawRef={redrawRef}
                  onReady={onReady}
                  onError={onError}
                  onComplete={onComplete}
                />
              </View>
              {coverScene && (
                <NativeImage source={{ uri: scene }} style={{ position: 'absolute', width, height }} resizeMode="cover" />
              )}
              {reels && <ReelsFrame width={width} under={reels.under} />}
            </StageGestures>
            {failed && (
              <View style={styles.overlay}>
                <Text style={styles.message}>영상을 불러오지 못했어요</Text>
                <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
                  <Text style={styles.retryText}>다시 시도</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
}

const SLIDE_RATE = 0.35;
const SIDE_SCALE = 0.88;
const SIDE_GAP = 10;

const styles = StyleSheet.create({
  area: { flex: 1 },
  row: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  side: { position: 'absolute', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.raised },
  frame: { ...hand.card, overflow: 'hidden', backgroundColor: colors.surface },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    padding: space.lg,
    backgroundColor: colors.surface,
  },
  message: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.body,
    textAlign: 'center',
  },
  retry: {
    ...hitArea,
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.text,
  },
  retryText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
