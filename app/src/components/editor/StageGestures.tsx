import { useEffect, useRef, type ReactNode } from 'react';
import { PanResponder, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { applyPinch, pinchOf, type Box, type Point } from '../../editor/geometry';
import type { Place } from '../../editor/overlays';
import { colors } from '../../theme';

// 잡은 것의 처음 위치와, 가운데를 뜻하는 값
export type Grip = { place: Place; center: number };

type Props = {
  width: number;
  height: number;
  // 화면 좌표의 너비
  canvasWidth: number;
  // 채팅 창 위로 올라가며 줄어든 비율
  scale: SharedValue<number>;
  selected: Box | null;
  // 옮기는 것이 놓인 자리. 가운데에 맞으면 안내선을 보인다
  centered: { x: boolean; y: boolean } | null;
  onTap: (point: Point) => void;
  // 옮길 것이 없으면 null을 돌려준다
  onGrab: (point: Point) => Grip | null;
  onMove: (place: Place) => void;
  onDrop: () => void;
  // 옮길 것이 없는 곳을 옆으로 밀 때. 앞뒤로 갈 곳이 있으면 넣는다
  onSlide?: (dx: number) => void;
  onSwipe?: (step: -1 | 1) => void;
  children: ReactNode;
};

const TAP_DISTANCE = 8;
const SWIPE_DISTANCE = 40;

const pointsOf = (e: GestureResponderEvent, scale: number): Point[] =>
  e.nativeEvent.touches.slice(0, 2).map(({ pageX, pageY }) => ({ x: pageX / scale, y: pageY / scale }));

export default function StageGestures(props: Props) {
  const { width, height, canvasWidth, selected, centered, children } = props;
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const start = useRef<Point>({ x: 0, y: 0 });
  // 손가락 수가 바뀌면 그때의 위치에서 다시 잰다
  const grip = useRef<(Grip & { from: Point[]; now: Place }) | null>(null);
  const moved = useRef(false);
  const sliding = useRef(false);

  const finish = () => {
    if (sliding.current) latest.current.onSlide?.(0);
    sliding.current = false;
    if (grip.current) latest.current.onDrop();
    else if (!moved.current) latest.current.onTap(start.current);
    grip.current = null;
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const toCanvas = latest.current.canvasWidth / latest.current.width;
        start.current = { x: e.nativeEvent.locationX * toCanvas, y: e.nativeEvent.locationY * toCanvas };
        moved.current = false;
        grip.current = null;
      },
      onPanResponderMove: (e, { dx, dy }) => {
        const points = pointsOf(e, latest.current.scale.get());
        if (!moved.current) {
          if (points.length < 2 && Math.hypot(dx, dy) < TAP_DISTANCE) return;
          moved.current = true;
          const grabbed = latest.current.onGrab(start.current);
          grip.current = grabbed && { ...grabbed, from: points, now: grabbed.place };
          sliding.current = !grabbed && !!latest.current.onSwipe && points.length === 1 && Math.abs(dx) > Math.abs(dy);
          return;
        }
        if (sliding.current) return latest.current.onSlide?.(dx);
        const held = grip.current;
        if (!held || points.length === 0) return;
        if (points.length !== held.from.length) {
          grip.current = { ...held, place: held.now, from: points };
          return;
        }
        held.now = applyPinch(held.place, pinchOf(held.from, points), latest.current, held.center);
        latest.current.onMove(held.now);
      },
      onPanResponderRelease: (_, { dx }) => {
        const swiped = sliding.current && Math.abs(dx) > SWIPE_DISTANCE;
        finish();
        if (swiped) latest.current.onSwipe?.(dx < 0 ? 1 : -1);
      },
      onPanResponderTerminate: finish,
    }),
  ).current;

  const ratio = width / canvasWidth;
  return (
    <View {...pan.panHandlers} style={{ width, height, overflow: 'hidden' }} accessible accessibilityLabel="미리보기">
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {children}
        {selected && (
          <View
            style={[
              styles.frame,
              {
                left: (selected.x - (selected.width * selected.scale) / 2) * ratio,
                top: (selected.y - (selected.height * selected.scale) / 2) * ratio,
                width: selected.width * selected.scale * ratio,
                height: selected.height * selected.scale * ratio,
                transform: [{ rotate: `${selected.rotation}deg` }],
              },
            ]}
          />
        )}
        {centered?.x && <View style={[styles.guide, { left: width / 2 - 0.5, width: 1, height }]} />}
        {centered?.y && <View style={[styles.guide, { top: height / 2 - 0.5, height: 1, width }]} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', borderWidth: 2, borderColor: colors.onVideo },
  guide: { position: 'absolute', backgroundColor: colors.accent },
});
