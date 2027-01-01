import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ban } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { artOf } from '../../editor/artStickers';
import { LOOPS, poseAt, type OverlayLoop } from '../../editor/loops';
import { colors, fonts, fontSize, radius, space } from '../../theme';
import { ICON_SIZE } from './ToolItem';

const TILE = 72;
const ITEM = 44;
const SAMPLE = 'heart-mint';

type Props = { selected: OverlayLoop; art?: string; onPick: (loop: OverlayLoop) => void };

function Sample({ loop, asset, time }: { loop: OverlayLoop; asset: number; time: SharedValue<number> }) {
  const moving = useAnimatedStyle(() => {
    const { dx, dy, sx, sy, rotation, turn } = poseAt(loop, time.value);
    return {
      transform: [
        { perspective: ITEM * 3.6 },
        { translateX: dx * ITEM },
        { translateY: dy * ITEM },
        { rotate: `${rotation}deg` },
        { scaleX: sx },
        { scaleY: sy },
        { rotateY: `${turn}deg` },
      ],
    };
  });
  return <Animated.Image source={asset} style={[styles.item, moving]} resizeMode="contain" />;
}

// 실제로 움직이는 견본으로 고른다
export default function LoopStrip({ selected, art = SAMPLE, onPick }: Props) {
  const reduced = useReducedMotion();
  const time = useSharedValue(0);
  useFrameCallback(({ timeSinceFirstFrame }) => {
    time.value = timeSinceFirstFrame / 1000;
  }, !reduced);
  const { asset } = artOf(art);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.body}>
      {LOOPS.map(({ value, label }) => (
        <Pressable
          key={value}
          style={styles.tile}
          onPress={() => onPick(value)}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ selected: value === selected }}
        >
          <View style={[styles.frame, value === selected && styles.selected]}>
            {value === 'none' ? (
              <Ban size={ICON_SIZE} color={colors.text} />
            ) : (
              <Sample loop={value} asset={asset} time={time} />
            )}
          </View>
          <Text style={[styles.label, value === selected && styles.selectedLabel]} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.xs },
  tile: { width: TILE, alignItems: 'center', gap: space.xs },
  frame: {
    width: TILE,
    height: TILE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.high,
    backgroundColor: colors.high,
    overflow: 'hidden',
  },
  selected: { borderColor: colors.text },
  item: { width: ITEM, height: ITEM },
  label: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  selectedLabel: { color: colors.text, fontFamily: fonts.semibold },
});
