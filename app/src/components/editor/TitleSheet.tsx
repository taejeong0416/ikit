import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Canvas, createPicture, Picture, type SkTypefaceFontProvider } from 'react-native-skia';

import { drawTitle, makeTitle } from '../../editor/drawTitle';
import { TAG_GROUPS, TAGS } from '../../editor/tags';
import { TITLE_GROUPS, TITLES, type TitleDesign } from '../../editor/titles';
import { colors, fonts, fontSize, radius, space } from '../../theme';
import SourceSearch from './SourceSearch';

const TILE = { width: 160, height: 150 };
const MARGIN = 12;

const SHEETS = {
  title: { title: '제목', items: TITLES, groups: TITLE_GROUPS, largest: 0.24 },
  tag: { title: '이름표', items: TAGS, groups: TAG_GROUPS, largest: 0.36 },
};
export type TitleSheetKind = keyof typeof SHEETS;

type Props = { kind: TitleSheetKind; fontMgr: SkTypefaceFontProvider; onPick: (title: TitleDesign) => void; onClose: () => void };

function Preview({ design, sample, largest, fontMgr }: { design: string; sample: string; largest: number; fontMgr: SkTypefaceFontProvider }) {
  const picture = useMemo(
    () =>
      createPicture((canvas) => {
        const title = makeTitle(design, sample, fontMgr);
        const scale = Math.min(
          (TILE.width - 2 * MARGIN) / title.width,
          (TILE.height - 2 * MARGIN) / title.height,
          largest,
        );
        canvas.translate(TILE.width / 2, TILE.height / 2);
        canvas.scale(scale, scale);
        drawTitle(canvas, title);
      }),
    [design, sample, largest, fontMgr],
  );
  return (
    <Canvas style={TILE} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

// 영상에 나오는 모양 그대로 그린 견본으로 고른다
export default function TitleSheet({ kind, fontMgr, onPick, onClose }: Props) {
  const { largest, ...list } = SHEETS[kind];
  return (
    <SourceSearch {...list} onClose={onClose}>
      {(found) => (
        <View style={styles.grid}>
          {found.map((title) => (
            <Pressable
              key={title.design}
              style={styles.cell}
              onPress={() => onPick(title)}
              accessibilityRole="button"
              accessibilityLabel={title.label}
            >
              <View style={styles.tile}>
                <Preview design={title.design} sample={title.sample} largest={largest} fontMgr={fontMgr} />
              </View>
              <Text style={styles.label} numberOfLines={1}>
                {title.label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </SourceSearch>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.md, paddingTop: space.sm },
  cell: { width: '50%', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs, paddingBottom: space.md },
  // 흰 글자와 검은 글자가 함께 보이는 바탕
  tile: { width: '100%', alignItems: 'center', borderRadius: radius.sm, backgroundColor: colors.sample, overflow: 'hidden' },
  label: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small },
});
