import { useEffect, useReducer, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Asset } from 'expo-asset';
import * as Device from 'expo-device';
import { File, Paths } from 'expo-file-system';
import { Asset as MediaAsset, requestPermissionsAsync } from 'expo-media-library';
import { exportVideoComposition, type FrameDrawer } from '@azzapp/react-native-skia-video';
import {
  Skia,
  TextAlign,
  useFonts,
  type SkParagraph,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import {
  CAPTIONS,
  CAPTION_FONT_SIZE,
  CAPTION_BOX_OPACITY,
  CAPTION_WIDTH,
  buildComposition,
  captionLayout,
  captionText,
  clipIndexAt,
  coverRect,
  exportButtonState,
  exportOptions,
  exportReducer,
  exportStatusText,
  formatGiB,
  saveResultMessage,
  toFilePath,
  type ExportState,
  type FontStatus,
} from '../video/composition';

const FONT_FAMILY = 'Pretendard';
const CLIP_SECONDS = 5;
const CLIP_MODULES: number[] = [
  require('../../assets/video/clip1.mp4'),
  require('../../assets/video/clip2.mp4'),
  require('../../assets/video/clip3.mp4'),
];

function buildCaptionParagraph(index: number, fontMgr: SkTypefaceFontProvider) {
  const paragraph = Skia.ParagraphBuilder.Make(
    {
      textAlign: TextAlign.Center,
      textStyle: {
        color: Skia.Color('white'),
        fontSize: CAPTION_FONT_SIZE,
        fontFamilies: [FONT_FAMILY],
      },
    },
    fontMgr,
  )
    .addText(captionText(index))
    .build();
  paragraph.layout(CAPTION_WIDTH);
  return paragraph;
}

async function downloadClip(module: number) {
  const asset = Asset.fromModule(module);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('시험 클립 경로를 얻지 못함');
  return toFilePath(asset.localUri);
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function ExportScreen() {
  const [state, dispatch] = useReducer(exportReducer, { status: 'idle' } as ExportState);
  const [fontFailed, setFontFailed] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const clipsRef = useRef<Promise<string[]> | null>(null);

  const fontMgr = useFonts(
    { [FONT_FAMILY]: [require('../../assets/fonts/Pretendard-Regular.otf')] },
    () => setFontFailed(true),
  );

  const loadClips = () => {
    clipsRef.current ??= Promise.all(CLIP_MODULES.map(downloadClip)).catch((e) => {
      clipsRef.current = null;
      throw e;
    });
    return clipsRef.current;
  };

  useEffect(() => {
    loadClips().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exporting = state.status === 'exporting';
  const fontStatus: FontStatus = fontFailed ? 'failed' : fontMgr ? 'loaded' : 'loading';
  const button = exportButtonState(fontStatus, exporting);

  const onExport = async () => {
    if (!fontMgr || exporting) return;
    dispatch({ type: 'start' });
    setSaveMessage('');
    const startedAt = Date.now();
    try {
      const paths = await loadClips();
      const videoComposition = buildComposition(
        paths.map((path, i) => ({ id: `clip${i + 1}`, path, duration: CLIP_SECONDS })),
      );
      const paragraphs: SkParagraph[] = CAPTIONS.map((_, i) => buildCaptionParagraph(i, fontMgr));
      const imagePaint = Skia.Paint();
      const boxPaint = Skia.Paint();
      boxPaint.setColor(Skia.Color('black'));
      boxPaint.setAlphaf(CAPTION_BOX_OPACITY);

      const drawFrame: FrameDrawer = ({ canvas, videoComposition: composition, currentTime, frames, width, height }) => {
        'worklet';
        const index = clipIndexAt(composition, currentTime);
        const frame = frames[composition.items[index].id];
        if (frame) {
          canvas.drawImageRect(
            frame.image,
            coverRect(frame.width, frame.height, width, height),
            { x: 0, y: 0, width, height },
            imagePaint,
          );
        }
        const paragraph = paragraphs[index];
        const layout = captionLayout(paragraph.getHeight());
        canvas.drawRect(layout.box, boxPaint);
        paragraph.paint(canvas, layout.paragraph.x, layout.paragraph.y);
      };

      const outPath = toFilePath(new File(Paths.cache, `ikit-export-${Date.now()}.mp4`).uri);
      await exportVideoComposition({
        videoComposition,
        drawFrame,
        onProgress: ({ framesCompleted, nbFrames }) =>
          dispatch({ type: 'progress', completed: framesCompleted, total: nbFrames }),
        ...exportOptions(),
        outPath,
      });
      const elapsedMs = Date.now() - startedAt;
      const bytes = new File('file://' + outPath).size;
      dispatch({ type: 'done', elapsedMs, bytes, path: outPath });
    } catch (e) {
      dispatch({ type: 'fail', message: errorMessage(e) });
    }
  };

  const onSave = async () => {
    if (state.status !== 'done') return;
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        setSaveMessage(saveResultMessage({ ok: false, reason: '권한 거부' }));
        return;
      }
      await MediaAsset.create('file://' + state.path);
      setSaveMessage(saveResultMessage({ ok: true }));
    } catch (e) {
      setSaveMessage(saveResultMessage({ ok: false, reason: errorMessage(e) }));
    }
  };

  const memory = Device.totalMemory == null ? '알 수 없음' : `${formatGiB(Device.totalMemory)} GiB`;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.info}>
          <Text style={styles.infoText}>{`모델명: ${Device.modelName ?? '알 수 없음'}`}</Text>
          <Text style={styles.infoText}>{`안드로이드 버전: ${Device.osVersion ?? '알 수 없음'}`}</Text>
          <Text style={styles.infoText}>{`전체 메모리: ${memory}`}</Text>
        </View>

        <Pressable
          style={[styles.button, !button.enabled && styles.buttonDisabled]}
          disabled={!button.enabled}
          onPress={onExport}
        >
          <Text style={styles.buttonText}>{button.label}</Text>
        </Pressable>

        <Text style={styles.status} selectable>
          {exportStatusText(state)}
        </Text>

        {state.status === 'done' && (
          <>
            <Pressable style={styles.button} onPress={onSave}>
              <Text style={styles.buttonText}>갤러리에 저장</Text>
            </Pressable>
            <Text style={styles.status}>{saveMessage}</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 12 },
  info: { gap: 4 },
  infoText: { fontSize: 14, color: '#333' },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#cfe3ff',
    alignItems: 'center',
  },
  buttonDisabled: { backgroundColor: '#eee' },
  buttonText: { fontSize: 16 },
  status: { fontSize: 14, color: '#333' },
});
