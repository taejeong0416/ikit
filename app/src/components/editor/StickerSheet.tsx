import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Content } from '../../editor/overlays';
import { EMOJIS, STICKER_GROUPS, STICKERS, type Emoji, type Sticker } from '../../editor/stickers';
import { colors, fonts, fontSize, space } from '../../theme';
import SourceSearch from './SourceSearch';

const COLUMNS = 6;
const STICKER_COLOR = '#FFE14D';

type Props = { onPick: (content: Content) => void; onClose: () => void };

const ITEMS: (Sticker | Emoji)[] = [...STICKERS, ...EMOJIS];
const GROUPS = [...STICKER_GROUPS, '이모지'];

export default function StickerSheet({ onPick, onClose }: Props) {
  return (
    <SourceSearch title="스티커" items={ITEMS} groups={GROUPS} onClose={onClose}>
      {(found) => {
        const stickers = found.filter((item): item is Sticker => 'path' in item);
        const emojis = found.filter((item): item is Emoji => 'text' in item);
        return (
          <>
            {stickers.length > 0 && <Text style={styles.section}>도형</Text>}
            <View style={styles.grid}>
              {stickers.map(({ name, label, path, weight }) => (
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
            {emojis.length > 0 && <Text style={styles.section}>이모지</Text>}
            <View style={styles.grid}>
              {emojis.map(({ text, label }) => (
                <Pressable
                  key={text}
                  style={styles.cell}
                  onPress={() => onPick({ kind: 'emoji', text })}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                >
                  <Text style={styles.emoji}>{text}</Text>
                </Pressable>
              ))}
            </View>
          </>
        );
      }}
    </SourceSearch>
  );
}

const styles = StyleSheet.create({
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
