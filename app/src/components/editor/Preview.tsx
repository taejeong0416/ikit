import { memo, useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { Image as NativeImage, Pressable, StyleSheet, Text, View } from 'react-native';
import { Canvas, Image } from 'react-native-skia';
import {
  useVideoCompositionPlayer,
  type FrameDrawer,
  type VideoComposition,
} from '@azzapp/react-native-skia-video';

import { colors, fonts, fontSize, hitArea, radius, space } from '../../theme';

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

type Props = {
  playerKey: string;
  composition: VideoComposition | null;
  drawFrame: FrameDrawer;
  scene: string;
  // 자르는 동안 잘리는 자리의 장면을 위에 덮는다
  coverScene: boolean;
  failed: boolean;
  playerRef: RefObject<ReelPlayerController | null>;
  redrawRef: RefObject<(() => void) | null>;
  onRetry: () => void;
  onPress: () => void;
  onReady: (composition: VideoComposition) => void;
  onError: (message: string) => void;
  onComplete: () => void;
};

export default function Preview({
  playerKey,
  composition,
  drawFrame,
  scene,
  coverScene,
  failed,
  playerRef,
  redrawRef,
  onRetry,
  onPress,
  onReady,
  onError,
  onComplete,
}: Props) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const height = Math.max(0, Math.floor(Math.min(area.height - 2 * space.xs, ((area.width - 2 * space.lg) * 16) / 9)));
  const width = Math.floor((height * 9) / 16);

  return (
    <View
      style={styles.area}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        // 숨겨져 크기가 0이 되어도 플레이어를 없애지 않는다
        if (w > 0 && h > 0) setArea({ width: w, height: h });
      }}
    >
      {width > 0 && (
        <Pressable
          style={{ width, height, backgroundColor: colors.surface, overflow: 'hidden' }}
          onPress={onPress}
          accessibilityLabel="미리보기"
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
          {failed && (
            <View style={styles.overlay}>
              <Text style={styles.message}>영상을 불러오지 못했어요</Text>
              <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
                <Text style={styles.retryText}>다시 시도</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.text,
  },
  retryText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
