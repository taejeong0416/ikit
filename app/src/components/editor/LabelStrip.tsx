import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, createPicture, Picture, type SkTypefaceFontProvider } from 'react-native-skia';

import { CAPTION_WIDTH } from '../../editor/caption';
import { drawLabel, makeLabel, type LabelLook } from '../../editor/drawLabel';
import { colors, fonts, fontSize, radius, space } from '../../theme';

const TILE = { width: 84, height: 60 };
const STEP = TILE.width + space.sm;
const FONT_SIZE = 64;
const SCALE = 0.36;

export type Sample<T extends string> = { value: T; label: string; look: Omit<LabelLook, 'fontSize'> };

type Props<T extends string> = {
  samples: Sample<T>[];
  text: string;
  fontMgr: SkTypefaceFontProvider;
  selected: T;
  onPick: (value: T) => void;
};

// 영상에 나오는 모양 그대로 그린 견본으로 고른다
export default function LabelStrip<T extends string>({ samples, text, fontMgr, selected, onPick }: Props<T>) {
  const looks = JSON.stringify(samples);
  const picture = useMemo(
    () =>
      createPicture((canvas) => {
        samples.forEach(({ look }, i) => {
          const label = makeLabel(text, { ...look, fontSize: FONT_SIZE }, fontMgr);
          canvas.save();
          canvas.translate(i * STEP + TILE.width / 2, TILE.height / 2);
          canvas.scale(SCALE, SCALE);
          drawLabel(canvas, label, -CAPTION_WIDTH / 2, -label.height / 2);
          canvas.restore();
        });
      }),
    // 부를 때마다 새로 만드는 samples 대신 내용으로 비교한다
    [looks, text, fontMgr],
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.body}>
      <View style={styles.tiles}>
        {samples.map(({ value, label }) => (
          <Pressable
            key={value}
            style={styles.tile}
            onPress={() => onPick(value)}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: value === selected }}
          >
            <View style={[styles.frame, value === selected && styles.selected]} />
            <Text style={[styles.label, value === selected && styles.selectedLabel]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        ))}
        <Canvas style={[styles.canvas, { width: samples.length * STEP }]} pointerEvents="none">
          <Picture picture={picture} />
        </Canvas>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.lg, paddingVertical: space.xs },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { width: TILE.width, alignItems: 'center', gap: space.xs },
  // 흰 글자와 흰 종이가 함께 보이는 바탕
  frame: { ...TILE, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.sample, backgroundColor: colors.sample },
  selected: { borderColor: colors.text },
  canvas: { position: 'absolute', left: 0, top: 0, height: TILE.height },
  label: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  selectedLabel: { color: colors.text, fontFamily: fonts.semibold },
});
