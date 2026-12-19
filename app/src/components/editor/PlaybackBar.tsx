import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Pause, Play, Redo2, Undo2 } from 'lucide-react-native';

import { formatTime } from '../../editor/timeline';
import { colors, disabledOpacity, fonts, fontSize, hitArea, size, space } from '../../theme';

type Props = {
  time: number;
  total: number;
  playing: boolean;
  canPlay: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onToggle: () => void;
  onUndo: () => void;
  onRedo: () => void;
};

export default function PlaybackBar({
  time,
  total,
  playing,
  canPlay,
  canUndo,
  canRedo,
  onToggle,
  onUndo,
  onRedo,
}: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.side}>
        <Text style={styles.time}>{`${formatTime(time)} / ${formatTime(total)}`}</Text>
      </View>
      <Pressable
        style={[hitArea, !canPlay && styles.disabled]}
        onPress={onToggle}
        disabled={!canPlay}
        accessibilityRole="button"
        accessibilityLabel={playing ? '일시정지' : '재생'}
        accessibilityState={{ disabled: !canPlay }}
      >
        {playing ? <Pause size={24} color={colors.text} fill={colors.text} /> : <Play size={24} color={colors.text} fill={colors.text} />}
      </Pressable>
      <View style={[styles.side, styles.right]}>
        <Pressable
          style={[hitArea, !canUndo && styles.disabled]}
          onPress={onUndo}
          disabled={!canUndo}
          accessibilityRole="button"
          accessibilityLabel="실행 취소"
          accessibilityState={{ disabled: !canUndo }}
        >
          <Undo2 size={24} color={colors.text} />
        </Pressable>
        <Pressable
          style={[hitArea, !canRedo && styles.disabled]}
          onPress={onRedo}
          disabled={!canRedo}
          accessibilityRole="button"
          accessibilityLabel="다시 실행"
          accessibilityState={{ disabled: !canRedo }}
        >
          <Redo2 size={24} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: size.playbar,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end' },
  time: {
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.body,
    fontVariant: ['tabular-nums'],
  },
  disabled: { opacity: disabledOpacity },
});
