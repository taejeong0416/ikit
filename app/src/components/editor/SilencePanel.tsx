import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import MediaTools from '../../../modules/media-tools';
import type { Clip } from '../../editor/project';
import { keptSpans, LEVEL_RATE, PAUSES, quietSpans, savedBy, type Span } from '../../editor/silence';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type Props = {
  clip: Clip;
  path: string;
  onCut: (kept: Span[]) => void;
  onClose: () => void;
};

export default function SilencePanel({ clip, path, onCut, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { start, end } = clip;
  // 읽는 동안에는 null이다
  const [quiet, setQuiet] = useState<Span[] | null>(null);
  const [pause, setPause] = useState(PAUSES[1]);

  useEffect(() => {
    let closed = false;
    MediaTools.readLevels(path, start, end, LEVEL_RATE).then(
      (levels) => !closed && setQuiet(quietSpans(levels, start)),
      () => !closed && setQuiet([]),
    );
    return () => {
      closed = true;
    };
  }, [path, start, end]);

  const kept = keptSpans(clip, quiet ?? [], pause);
  const { count, seconds } = savedBy(clip, kept);
  const found =
    count > 0
      ? `${count}군데를 지우면 ${seconds.toFixed(1)}초가 줄어요`
      : quiet?.some((span) => span.end - span.start >= PAUSES[0] * clip.speed)
        ? `${pause}초 넘게 쉬는 곳이 없어요`
        : '말이 끊긴 곳을 찾지 못했어요';

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + space.md }]}>
      <View style={styles.header}>
        <Text style={styles.title}>쉬는 곳 지우기</Text>
        <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
          <Text style={styles.closeText}>닫기</Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        <View style={styles.bar}>
          {kept.map((span) => (
            <View
              key={span.start}
              style={[
                styles.kept,
                {
                  left: `${((span.start - start) / (end - start)) * 100}%`,
                  width: `${((span.end - span.start) / (end - start)) * 100}%`,
                },
              ]}
            />
          ))}
        </View>
        {quiet === null ? <ActivityIndicator color={colors.text} /> : <Text style={styles.found}>{found}</Text>}
        <View style={styles.row}>
          {PAUSES.map((value) => (
            <Pressable
              key={value}
              style={[styles.chip, value === pause && styles.chipSelected]}
              onPress={() => setPause(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: value === pause }}
            >
              <Text style={[styles.chipText, value === pause && styles.chipTextSelected]}>{value}초 이상</Text>
            </Pressable>
          ))}
          <Pressable
            style={[styles.button, count === 0 && styles.disabled]}
            disabled={count === 0}
            onPress={() => onCut(kept)}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>지우기</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: size.hit,
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  close: { ...hitArea, paddingHorizontal: space.sm },
  closeText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  body: { gap: space.md, paddingHorizontal: space.lg },
  // 남는 구간만 밝게 보인다
  bar: { height: 12, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.bg },
  kept: { position: 'absolute', top: 0, bottom: 0, backgroundColor: colors.sub },
  found: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  chip: { ...hitArea, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.high },
  chipSelected: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body },
  chipTextSelected: { color: colors.bg, fontFamily: fonts.semibold },
  button: {
    ...hitArea,
    flex: 1,
    borderRadius: radius.full,
    backgroundColor: colors.accent,
  },
  disabled: { opacity: disabledOpacity },
  buttonText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
