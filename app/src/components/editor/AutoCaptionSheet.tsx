import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Line } from '../../editor/autoCaption';
import type { Project } from '../../editor/project';
import { hasModel, MODEL_SIZE, writeLines, type SpeechError, type SpeechStep } from '../../editor/speech';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type Props = {
  project: Project;
  // 맞게 써야 하는 이름
  hint: string[];
  onMade: (lines: Line[]) => void;
  // 받아쓰는 중에 닫으면 그만둔다
  onClose: () => void;
};

const STEP: Record<SpeechStep, string> = {
  download: '받아쓰기 모델을 내려받고 있어요',
  prepare: '소리를 준비하고 있어요',
  write: '말을 받아쓰고 있어요',
};
const FAILED: Record<SpeechError | 'empty', string> = {
  space: `휴대폰에 빈 공간이 모자라요. ${MODEL_SIZE}를 비우고 다시 눌러 주세요.`,
  download: '모델을 내려받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.',
  write: '받아쓰지 못했어요. 다른 앱을 닫고 다시 눌러 주세요.',
  empty: '말소리를 찾지 못했어요. 소리를 끈 클립은 받아쓰지 않아요.',
};

export default function AutoCaptionSheet({ project, hint, onMade, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [needsModel] = useState(() => !hasModel());
  const [work, setWork] = useState<{ step: SpeechStep; ratio: number } | null>(null);
  const [failed, setFailed] = useState<SpeechError | 'empty' | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const start = async () => {
    const controller = new AbortController();
    const { signal } = controller;
    abort.current = controller;
    setFailed(null);
    setWork({ step: 'prepare', ratio: 0 });
    try {
      const lines = await writeLines(project, {
        hint,
        signal,
        onStep: (step, ratio) => !signal.aborted && setWork({ step, ratio }),
      });
      if (signal.aborted) return;
      if (lines.length > 0) return onMade(lines);
      setFailed('empty');
    } catch (e) {
      if (signal.aborted) return;
      setFailed((e as Error).message as SpeechError);
    }
    setWork(null);
  };

  const percent = work && Math.min(100, Math.round(work.ratio * 100));
  return (
    <View style={styles.root}>
      <Pressable style={styles.fill} onPress={work ? undefined : onClose} accessibilityLabel="자동 자막 닫기" />
      <View style={[styles.sheet, { paddingBottom: space.lg + insets.bottom }]}>
        <View style={styles.header}>
          <Text style={styles.title}>자동 자막</Text>
          <Pressable style={hitArea} onPress={onClose} accessibilityRole="button">
            <Text style={styles.close}>{work ? '그만두기' : '닫기'}</Text>
          </Pressable>
        </View>
        {work ? (
          <View style={styles.body} accessibilityLiveRegion="polite">
            <Text style={styles.text}>
              {STEP[work.step]}
              {percent! > 0 && ` ${percent}%`}
            </Text>
            <View style={styles.progress}>
              {percent! > 0 ? (
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${percent!}%` }]} />
                </View>
              ) : (
                <ActivityIndicator color={colors.text} />
              )}
            </View>
          </View>
        ) : (
          <View style={styles.body}>
            {failed ? (
              <Text style={styles.text}>{FAILED[failed]}</Text>
            ) : (
              <>
                <Text style={styles.text}>
                  영상과 녹음에 든 한국어 말을 자막으로 써요.{'\n'}휴대폰 안에서만 받아써서 영상이 밖으로 나가지 않아요.
                </Text>
                {needsModel && (
                  <Text style={styles.text}>
                    처음 한 번 받아쓰기 모델 {MODEL_SIZE}를 내려받아요.{'\n'}와이파이에서 받는 편이 좋아요.
                  </Text>
                )}
                {project.captions.length > 0 && (
                  <Text style={styles.warn}>지금 있는 자막 {project.captions.length}개는 새 자막으로 바뀌어요.</Text>
                )}
              </>
            )}
            <Pressable style={styles.button} onPress={start} accessibilityRole="button">
              <Text style={styles.buttonText}>{failed ? '다시 하기' : needsModel ? '내려받고 자막 만들기' : '자막 만들기'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  fill: { flex: 1 },
  sheet: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, backgroundColor: colors.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: space.sm,
  },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  close: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  body: { gap: space.md, paddingHorizontal: space.lg, paddingTop: space.sm },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
  warn: { color: colors.warn, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 22 },
  progress: { justifyContent: 'center', height: 24 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.line },
  bar: { height: 6, backgroundColor: colors.text },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    height: size.cta,
    marginTop: space.xs,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
  },
  buttonText: { color: colors.onAccent, fontFamily: fonts.semibold, fontSize: fontSize.large },
});
