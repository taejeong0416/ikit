import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { PanResponder, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { X } from 'lucide-react-native';
import Animated, {
  FadeIn,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Mood } from '../../data/dialogs';
import { dragHeight, EDGE, folds, HEAD, LEAST, mostHeight, USUAL, windowHeight } from '../../editor/chatWindow';
import { colors, float, fonts, fontSize, hand, hitArea, radius, size, space } from '../../theme';
import Assistant, { FACE } from '../Assistant';
import Press from '../Press';
import { isStill, useAwake, useStill } from '../useStill';

const BUTTON_FACE = { width: 48, height: 41 };
const OPEN = { stiffness: 250, damping: 26, mass: 1 };
const CLOSE = { stiffness: 380, damping: 37, mass: 1 };
const RESIZE = { duration: 240 };
const STEP = 60;
const BLINK = { every: 3800, shut: 140 };

export type ChatMotion = ReturnType<typeof useChatWindow>;

// progress는 0이면 버튼, 1이면 창이다. 창, 캐릭터, 영상이 이 값 하나를 따라 움직인다
export function useChatWindow(open: boolean, room: number, inset: number | null) {
  const still = useStill();
  const progress = useSharedValue(0);
  const height = useSharedValue(USUAL);
  const keyboard = useSharedValue(0);
  // 창 위쪽에서 마지막 말풍선 옆 얼굴까지
  const seat = useSharedValue(0);
  const [settled, setSettled] = useState(false);
  const [needed, setNeeded] = useState(0);
  const [held, setHeld] = useState<number | null>(null);
  const most = mostHeight(room, inset);
  const target = windowHeight(needed, held, most);

  useEffect(() => {
    if (open) setHeld(null);
    if (still) {
      progress.set(open ? 1 : 0);
      setSettled(open);
      return;
    }
    progress.set(
      withSpring(open ? 1 : 0, open ? OPEN : CLOSE, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(setSettled, open);
      }),
    );
  }, [open, still, progress]);
  const resize = useCallback((to: number) => height.set(still ? to : withTiming(to, RESIZE)), [still, height]);
  // 끌어 내려 접었다가 다시 열 때도 맞춘다
  useEffect(() => {
    if (open) resize(target);
  }, [open, resize, target]);
  useEffect(() => {
    keyboard.set(still ? (inset ?? 0) : withTiming(inset ?? 0, RESIZE));
  }, [inset, still, keyboard]);

  // 놓은 높이가 전과 같아도 끌던 자리에서 돌아오게 한다
  const hold = (to: number) => {
    const next = Math.min(most, Math.max(LEAST, to));
    setHeld(next);
    resize(next);
  };
  return { progress, height, keyboard, seat, most, hold, need: setNeeded, shown: open || settled, moving: open !== settled };
}

// 버튼 안의 얼굴. 가만히 있을 때만 눈을 깜빡인다
function ButtonFace({ mood }: { mood: Mood }) {
  const still = useStill();
  const awake = useAwake();
  const [shut, setShut] = useState(false);
  const idle = mood === 'smile' && awake && !still;
  useEffect(() => {
    if (!idle) return;
    let opening: ReturnType<typeof setTimeout>;
    const blinking = setInterval(() => {
      setShut(true);
      opening = setTimeout(() => setShut(false), BLINK.shut);
    }, BLINK.every);
    return () => {
      clearInterval(blinking);
      clearTimeout(opening);
      setShut(false);
    };
  }, [idle]);

  // 편집이 끝나면 두 번 뛴다
  const jump = useSharedValue(0);
  useEffect(() => {
    if (mood !== 'happy' || isStill()) return;
    const hop = (up: number) => [withTiming(-up, { duration: 150 }), withTiming(0, { duration: 150 })];
    jump.set(withSequence(...hop(12), ...hop(7)));
  }, [mood, jump]);
  const jumping = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }] }));
  // 그림을 갈아 끼우면 비는 순간이 있어 감은 얼굴을 겹쳐 둔다
  return (
    <Animated.View style={jumping}>
      <View style={shut && styles.hidden}>
        <Assistant mood={mood} face box={BUTTON_FACE} />
      </View>
      <View style={[StyleSheet.absoluteFill, !shut && styles.hidden]}>
        <Assistant mood="sleep" face box={BUTTON_FACE} />
      </View>
    </Animated.View>
  );
}

type Props = {
  motion: ChatMotion;
  // 편집기의 너비
  width: number;
  // 버튼의 오른쪽 아래 자리
  anchor: { right: number; bottom: number };
  mood: Mood;
  // 접은 동안 온 답과 그 말풍선의 자리
  said: string | null;
  sayAt: ViewStyle;
  onOpen: () => void;
  onClose: () => void;
  children: ReactNode;
};

const between = (progress: SharedValue<number>, from: number, to: number) => {
  'worklet';
  return from + (to - from) * progress.value;
};

// 화면 위에 떠 있다가 누르면 채팅 창으로 커지는 버튼
export default function ChatWindow({ motion, width, anchor, mood, said, sayAt, onOpen, onClose, children }: Props) {
  const { progress, height, keyboard, seat, shown, moving } = motion;
  const full = width - 2 * EDGE;

  const shell = useAnimatedStyle(() => ({
    right: between(progress, anchor.right, EDGE),
    bottom: between(progress, anchor.bottom, EDGE + keyboard.value),
    width: between(progress, size.chat, full),
    height: between(progress, size.chat, height.value),
    borderRadius: between(progress, size.chat / 2, radius.lg),
  }));
  const body = useAnimatedStyle(() => ({
    height: height.value,
    opacity: interpolate(progress.value, [0.15, 0.6], [0, 1], 'clamp'),
  }));
  // 옮겨 가는 캐릭터가 제목과 겹치지 않게 늦게 나온다
  const head = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0.75, 0.95], [0, 1], 'clamp') }));
  const flying = useAnimatedStyle(() => {
    const right = width - EDGE - space.lg - FACE.width / 2;
    const bottom = EDGE + keyboard.value + height.value - seat.value - FACE.height / 2;
    return {
      right: between(progress, anchor.right + size.chat / 2, right) - BUTTON_FACE.width / 2,
      bottom: between(progress, anchor.bottom + size.chat / 2, bottom) - BUTTON_FACE.height / 2,
      transform: [{ scale: between(progress, 1, FACE.width / BUTTON_FACE.width) }],
    };
  });

  const latest = useRef({ motion, onClose });
  useEffect(() => {
    latest.current = { motion, onClose };
  });
  const from = useRef(0);
  const [pan] = useState(() => {
    const drop = () => {
      const { motion: now, onClose: close } = latest.current;
      if (folds(now.height.get(), now.most)) close();
      else now.hold(now.height.get());
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        from.current = latest.current.motion.height.get();
      },
      onPanResponderMove: (_, { dy }) => {
        const now = latest.current.motion;
        now.height.set(dragHeight(from.current, dy, now.most));
      },
      onPanResponderRelease: drop,
      onPanResponderTerminate: drop,
    });
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {said !== null && !shown && (
        <Animated.View style={[styles.say, sayAt]} entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)}>
          <Press style={styles.sayBox} onPress={onOpen} accessibilityRole="button" accessibilityLiveRegion="polite">
            <Text style={styles.sayText} numberOfLines={2}>
              {said}
            </Text>
          </Press>
        </Animated.View>
      )}
      {!shown && (
        <Press
          style={[styles.button, anchor]}
          onPress={onOpen}
          accessibilityRole="button"
          accessibilityLabel={mood === 'think' ? '채팅 펼치기, 답을 쓰고 있어요' : '채팅으로 편집하기'}
        >
          <ButtonFace mood={mood} />
        </Press>
      )}
      {shown && (
        <Animated.View style={[styles.shell, shell]}>
          <Animated.View style={[{ width: full }, body]}>
            <Animated.View style={[styles.head, head]} {...pan.panHandlers}>
              <View
                style={styles.grip}
                accessible
                accessibilityRole="adjustable"
                accessibilityLabel="채팅 창 크기"
                accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                onAccessibilityAction={(e) =>
                  motion.hold(height.get() + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP))
                }
              >
                <View style={styles.bar} />
              </View>
              <Text style={styles.title} accessibilityRole="header">
                채팅
              </Text>
              <Press style={hitArea} onPress={onClose} accessibilityRole="button" accessibilityLabel="채팅 접기">
                <X size={22} color={colors.text} />
              </Press>
            </Animated.View>
            {children}
          </Animated.View>
        </Animated.View>
      )}
      {shown && moving && (
        <Animated.View style={[styles.flying, flying]} pointerEvents="none">
          <Assistant mood={mood} face box={BUTTON_FACE} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  button: {
    position: 'absolute',
    width: size.chat,
    height: size.chat,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: size.chat / 2,
    backgroundColor: colors.bg,
    ...float,
  },
  shell: { position: 'absolute', overflow: 'hidden', backgroundColor: colors.bg, ...float },
  flying: { position: 'absolute' },
  head: {
    height: HEAD,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.xs,
    paddingLeft: space.lg,
    paddingRight: space.xs,
  },
  grip: { position: 'absolute', top: 0, left: 0, right: 0, height: 24, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  say: { position: 'absolute', right: space.lg, maxWidth: 280 },
  sayBox: {
    minHeight: size.hit,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    ...hand.button,
    backgroundColor: colors.text,
  },
  sayText: { color: colors.bg, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 21 },
});
