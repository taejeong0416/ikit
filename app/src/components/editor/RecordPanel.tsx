import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, useAudioRecorder } from 'expo-audio';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, disabledOpacity, fonts, fontSize, hitArea, radius, size, space } from '../../theme';

type Props = {
  canRecord: boolean;
  // 릴스가 재생 중인지. 녹음은 재생과 함께 멈춘다
  playing: boolean;
  onStart: () => void;
  onStop: () => void;
  // 녹음하지 못했으면 null이다
  onRecorded: (uri: string | null) => void;
  onClose: () => void;
};

export default function RecordPanel({ canRecord, playing, onStart, onStop, onRecorded, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [recording, setRecording] = useState(false);
  const finished = useRef(false);

  const start = async () => {
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      onStart();
      setRecording(true);
    } catch {
      onRecorded(null);
    }
  };

  useEffect(() => {
    if (!recording || playing || finished.current) return;
    finished.current = true;
    recorder.stop().then(
      () => onRecorded(recorder.uri),
      () => onRecorded(null),
    );
  }, [recording, playing, recorder, onRecorded]);

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom + space.sm }]}>
      <View style={styles.header}>
        <Text style={styles.title}>{recording ? '녹음하고 있어요' : '녹음'}</Text>
        {!recording && (
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>닫기</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.body}>
        <Pressable
          style={[styles.button, !canRecord && styles.disabled]}
          disabled={!canRecord}
          onPress={recording ? onStop : start}
          accessibilityRole="button"
          accessibilityLabel={recording ? '녹음 멈추기' : '녹음 시작'}
        >
          <View style={recording ? styles.stop : styles.dot} />
        </Pressable>
        <Text style={styles.hint}>
          {recording ? '누르면 멈추고 영상에 넣어요' : '재생선부터 녹음해요. 그동안 영상 소리는 꺼져요'}
        </Text>
      </View>
    </View>
  );
}

const BUTTON = 64;

const styles = StyleSheet.create({
  root: {
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.raised,
  },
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
  body: { alignItems: 'center', gap: space.sm, minHeight: size.toolRow },
  button: {
    width: BUTTON,
    height: BUTTON,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BUTTON / 2,
    borderWidth: 3,
    borderColor: colors.text,
  },
  disabled: { opacity: disabledOpacity },
  dot: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent },
  stop: { width: 24, height: 24, borderRadius: 4, backgroundColor: colors.accent },
  hint: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
});
