import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { Content } from '../../editor/overlays';
import { EMOJIS, STICKERS } from '../../editor/stickers';
import { colors, fonts, fontSize, hitArea, radius, space } from '../../theme';

const COLUMNS = 6;
const STICKER_COLOR = '#FFE14D';

type Props = { onPick: (content: Content) => void; onClose: () => void };

export default function StickerSheet({ onPick, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Pressable style={styles.fill} onPress={onClose} accessibilityLabel="스티커 닫기" />
      <View style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>스티커</Text>
          <Pressable style={hitArea} onPress={onClose} accessibilityRole="button">
            <Text style={styles.close}>닫기</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingBottom: space.lg + insets.bottom }}>
          <Text style={styles.section}>도형</Text>
          <View style={styles.grid}>
            {STICKERS.map(({ name, label, path, weight }) => (
              <Pressable
                key={name}
                style={styles.cell}
                onPress={() => onPick({ kind: 'sticker', name, color: STICKER_COLOR })}
                accessibilityRole="button"
                accessibilityLabel={label}
              >
                <Svg width={40} height={40} viewBox="0 0 100 100">
                  <Path
                    d={path}
                    fill={weight ? 'none' : STICKER_COLOR}
                    stroke={weight ? STICKER_COLOR : undefined}
                    strokeWidth={weight}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </Pressable>
            ))}
          </View>
          <Text style={styles.section}>이모지</Text>
          <View style={styles.grid}>
            {EMOJIS.map((text) => (
              <Pressable
                key={text}
                style={styles.cell}
                onPress={() => onPick({ kind: 'emoji', text })}
                accessibilityRole="button"
              >
                <Text style={styles.emoji}>{text}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  fill: { flex: 1 },
  sheet: {
    height: '60%',
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.surface,
  },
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
  section: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.xs,
    color: colors.sub,
    fontFamily: fonts.regular,
    fontSize: fontSize.small,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.sm },
  cell: { width: `${100 / COLUMNS}%`, height: 60, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 32, lineHeight: 42, color: colors.text },
});
