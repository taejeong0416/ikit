import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exportPercent } from '../../editor/timeline';
import { formatMB, formatSeconds, type ExportState } from '../../video/composition';
import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, space } from '../../theme';

type Props = {
  state: ExportState;
  saveText: string | null;
  canSave: boolean;
  onSave: () => void;
  onRetry: () => void;
  onClose: () => void;
};

const SHEET_OFFSET = 320;

export default function ExportSheet({ state, saveText, canSave, onSave, onRetry, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(SHEET_OFFSET)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [slide]);

  const exporting = state.status === 'idle' || state.status === 'exporting';
  const percent = state.status === 'exporting' ? exportPercent(state.completed, state.total) : 0;

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.sheet, { paddingBottom: space.xl + insets.bottom, transform: [{ translateY: slide }] }]}>
        {exporting && (
          <>
            <Text style={styles.title}>영상 내보내는 중</Text>
            <View
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: percent }}
            >
              <View style={[styles.fill, { width: `${percent}%` }]} />
            </View>
            <Text style={styles.percent}>{`${percent}%`}</Text>
          </>
        )}

        {state.status === 'done' && (
          <>
            <Text style={styles.title}>내보내기를 마쳤어요</Text>
            <Text style={styles.info}>{`걸린 시간 ${formatSeconds(state.elapsedMs)}초`}</Text>
            <Text style={styles.info}>{`파일 크기 ${formatMB(state.bytes)}MB`}</Text>
            {saveText && <Text style={styles.info}>{saveText}</Text>}
            <View style={styles.buttons}>
              <Pressable style={styles.secondary} onPress={onClose} accessibilityRole="button">
                <Text style={styles.secondaryText}>닫기</Text>
              </Pressable>
              <Pressable
                style={[styles.primary, !canSave && styles.disabled]}
                onPress={onSave}
                disabled={!canSave}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSave }}
              >
                <Text style={styles.primaryText}>갤러리에 저장</Text>
              </Pressable>
            </View>
          </>
        )}

        {state.status === 'failed' && (
          <>
            <Text style={styles.title}>영상을 내보내지 못했어요</Text>
            <Text style={styles.info}>{state.message}</Text>
            <View style={styles.buttons}>
              <Pressable style={styles.secondary} onPress={onClose} accessibilityRole="button">
                <Text style={styles.secondaryText}>닫기</Text>
              </Pressable>
              <Pressable style={styles.primary} onPress={onRetry} accessibilityRole="button">
                <Text style={styles.primaryText}>다시 시도</Text>
              </Pressable>
            </View>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    gap: space.md,
    padding: space.xl,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  track: { height: 8, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.raised },
  fill: { height: '100%', backgroundColor: colors.accent },
  percent: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
    fontVariant: ['tabular-nums'],
  },
  info: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  primary: {
    ...hitArea,
    flex: 1,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  disabled: { opacity: disabledOpacity },
  primaryText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.body },
  secondary: {
    ...hitArea,
    flex: 1,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  secondaryText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
