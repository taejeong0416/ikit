import { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Canvas,
  Paragraph,
  Skia,
  useFonts,
  type SkTypefaceFontProvider,
} from 'react-native-skia';

import { MIN_WIDTH, SAMPLE_A, SAMPLE_B, WIDTHS } from '../samples';
import { countWordJoiners, toDisplayText } from '../text/wordJoiner';

const FONT_FAMILY = 'Pretendard';
const FONT_SIZE = 20;
const FONT_CHECK_WIDTH = 1000;

function buildParagraph(text: string, fontMgr: SkTypefaceFontProvider | null, width: number) {
  const builder = fontMgr
    ? Skia.ParagraphBuilder.Make(
        {
          textStyle: {
            color: Skia.Color('black'),
            fontSize: FONT_SIZE,
            fontFamilies: [FONT_FAMILY],
          },
        },
        fontMgr,
      )
    : Skia.ParagraphBuilder.Make({
        textStyle: { color: Skia.Color('black'), fontSize: FONT_SIZE },
      });
  const paragraph = builder.addText(text).build();
  paragraph.layout(width);
  return paragraph;
}

export default function LineBreakScreen() {
  const [text, setText] = useState(SAMPLE_A);
  const [width, setWidth] = useState(WIDTHS[1]);
  const [widthText, setWidthText] = useState(String(WIDTHS[1]));
  const [fontFailed, setFontFailed] = useState(false);

  const fontMgr = useFonts(
    { [FONT_FAMILY]: [require('../../assets/fonts/Pretendard-Regular.otf')] },
    () => setFontFailed(true),
  );

  const displayText = useMemo(() => toDisplayText(text), [text]);

  const original = useMemo(
    () => (fontMgr ? buildParagraph(text, fontMgr, width) : null),
    [fontMgr, text, width],
  );
  const display = useMemo(
    () => (fontMgr ? buildParagraph(displayText, fontMgr, width) : null),
    [fontMgr, displayText, width],
  );

  const fontCheck = useMemo(() => {
    if (!fontMgr) return '글꼴 로드 중';
    if (fontFailed) return '글꼴 로드 실패';
    const pretendard = buildParagraph(SAMPLE_A, fontMgr, FONT_CHECK_WIDTH).getLongestLine();
    const system = buildParagraph(SAMPLE_A, null, FONT_CHECK_WIDTH).getLongestLine();
    return `Pretendard ${pretendard.toFixed(1)} / 시스템 ${system.toFixed(1)}`;
  }, [fontMgr, fontFailed]);

  const applyWidth = (value: number) => {
    const clamped = Math.max(MIN_WIDTH, value);
    setWidth(clamped);
    setWidthText(String(clamped));
  };

  const onWidthTextChange = (value: string) => {
    setWidthText(value);
    const n = parseInt(value, 10);
    if (!Number.isNaN(n)) setWidth(Math.max(MIN_WIDTH, n));
  };

  const canvasHeight = (p: typeof original) => Math.max(1, Math.ceil(p ? p.getHeight() : 0));

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          multiline
          textAlignVertical="top"
        />

        <View style={styles.row}>
          <Pressable style={styles.button} onPress={() => setText(SAMPLE_A)}>
            <Text style={styles.buttonText}>기본 문장</Text>
          </Pressable>
          <Pressable style={styles.button} onPress={() => setText(SAMPLE_B)}>
            <Text style={styles.buttonText}>긴 어절</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          {WIDTHS.map((w) => (
            <Pressable
              key={w}
              style={[styles.button, width === w && styles.buttonActive]}
              onPress={() => applyWidth(w)}
            >
              <Text style={styles.buttonText}>{w}</Text>
            </Pressable>
          ))}
          <TextInput
            style={styles.widthInput}
            value={widthText}
            onChangeText={onWidthTextChange}
            onEndEditing={() => applyWidth(width)}
            keyboardType="numeric"
          />
        </View>

        <ScrollView horizontal keyboardShouldPersistTaps="handled">
          <View>
            <Canvas style={{ width, height: canvasHeight(original) }}>
              <Paragraph paragraph={original} x={0} y={0} width={width} />
            </Canvas>
            <View style={styles.divider} />
            <Canvas style={{ width, height: canvasHeight(display) }}>
              <Paragraph paragraph={display} x={0} y={0} width={width} />
            </Canvas>
          </View>
        </ScrollView>

        <Text style={styles.debug}>
          {`원문 길이 ${text.length} / 원문 U+2060 ${countWordJoiners(text)} / 표시용 U+2060 ${countWordJoiners(displayText)}`}
        </Text>
        <Text style={styles.debug}>{`글꼴 확인 (줄 폭, 너비 ${FONT_CHECK_WIDTH}): ${fontCheck}`}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  content: { padding: 16, gap: 12 },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 8,
    fontSize: 16,
  },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  button: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#eee',
  },
  buttonActive: { backgroundColor: '#cfe3ff' },
  buttonText: { fontSize: 15 },
  widthInput: {
    minWidth: 72,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 15,
  },
  divider: { height: 1, backgroundColor: '#ccc', marginVertical: 8 },
  debug: { fontSize: 13, color: '#333' },
});
