import { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { exportPercent } from '../../editor/timeline';
import type { SaveState } from '../../editor/useReelExport';
import { colors, fonts, fontSize, radius, space } from '../../theme';
import type { ExportState } from '../../video/composition';
import Button from '../Button';

type Props = {
  state: ExportState;
  saveState: SaveState;
  coverState: SaveState;
  cover: string;
  // 가로를 세로로 나눈 값
  aspect: number;
  // 커버를 이미지로 저장할 수 있는지
  canSaveCover: boolean;
  // 완성한 뒤 할 일
  note: string | null;
  onSave: () => void;
  onSaveCover: () => void;
  onShare: () => void;
  onRetry: () => void;
  onClose: () => void;
};

const SHEET_OFFSET = 320;
const COVER_HEIGHT = 144;
const SAVE_LABEL: Record<SaveState, string> = {
  idle: '갤러리에 저장',
  saving: '저장하는 중',
  saved: '갤러리에 저장했어요',
  denied: '갤러리에 저장',
  failed: '갤러리에 저장',
};
const COVER_LABEL = { saving: '저장하는 중', saved: '커버를 저장했어요' } as Partial<Record<SaveState, string>>;
const SAVE_ERROR: Partial<Record<SaveState, string>> = {
  denied: '사진과 동영상 권한을 허용하면 저장할 수 있어요',
  failed: '저장하지 못했어요. 저장 공간을 확인하고 다시 눌러 주세요',
};

export default function ExportSheet(props: Props) {
  const { state, saveState, coverState, cover, aspect, canSaveCover, note } = props;
  const { onSave, onSaveCover, onShare, onRetry, onClose } = props;
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(SHEET_OFFSET)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [slide]);

  const exporting = state.status === 'idle' || state.status === 'exporting';
  const error = SAVE_ERROR[saveState] ?? SAVE_ERROR[coverState];
  const percent = state.status === 'exporting' ? exportPercent(state.completed, state.total) : 0;

  return (
    <View style={styles.root}>
      <Animated.View
        style={[styles.sheet, { paddingBottom: space.lg + insets.bottom, transform: [{ translateY: slide }] }]}
      >
        {exporting && (
          <>
            <Text style={styles.title}>릴스를 만들고 있어요</Text>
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
            <View style={styles.result}>
              <Image source={{ uri: cover }} style={[styles.cover, { width: COVER_HEIGHT * aspect }]} resizeMethod="resize" />
              <View style={styles.resultText}>
                <Text style={styles.title}>릴스를 완성했어요</Text>
                {note && <Text style={styles.info}>{note}</Text>}
                {error && <Text style={styles.info}>{error}</Text>}
              </View>
            </View>
            <Button
              label={SAVE_LABEL[saveState]}
              disabled={saveState === 'saving' || saveState === 'saved'}
              onPress={onSave}
            />
            <Button label="공유하기" kind="secondary" onPress={onShare} />
            <Button
              label={COVER_LABEL[coverState] ?? '커버 이미지 저장'}
              kind="secondary"
              disabled={!canSaveCover || coverState === 'saving' || coverState === 'saved'}
              onPress={onSaveCover}
            />
            <Button label="편집으로 돌아가기" kind="text" onPress={onClose} />
          </>
        )}

        {state.status === 'failed' && (
          <>
            <Text style={styles.title}>릴스를 만들지 못했어요</Text>
            <Text style={styles.info}>편집한 내용은 그대로 있어요. 다시 시도해 주세요.</Text>
            <Button label="다시 시도" onPress={onRetry} />
            <Button label="편집으로 돌아가기" kind="text" onPress={onClose} />
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    gap: space.sm,
    padding: space.lg,
    paddingTop: space.xl,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  track: { height: 8, marginTop: space.sm, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.line },
  fill: { height: '100%', backgroundColor: colors.accent },
  percent: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: fontSize.large,
    fontVariant: ['tabular-nums'],
  },
  result: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginBottom: space.md },
  cover: { height: COVER_HEIGHT, borderRadius: radius.sm, backgroundColor: colors.raised },
  resultText: { flex: 1, gap: space.sm },
  info: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
});
