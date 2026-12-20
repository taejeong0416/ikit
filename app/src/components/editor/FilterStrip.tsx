import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Canvas, ColorMatrix, Group, Image, rect, rrect, useImage } from 'react-native-skia';

import { FILTERS, type FilterKey } from '../../editor/color';
import { colors, fonts, fontSize, radius, space } from '../../theme';

const TILE = 56;
const STEP = TILE + space.sm;

type Props = { scene: string; selected: FilterKey; onSelect: (key: FilterKey) => void };

// 지금 장면에 필터를 입힌 모습으로 고른다
export default function FilterStrip({ scene, selected, onSelect }: Props) {
  const image = useImage(scene);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.body}>
      <View>
        <Canvas style={styles.canvas} pointerEvents="none">
          {FILTERS.map(({ key, matrix }, i) => (
            <Group key={key} clip={rrect(rect(i * STEP, 0, TILE, TILE), radius.sm, radius.sm)}>
              <Image image={image} x={i * STEP} y={0} width={TILE} height={TILE} fit="cover">
                <ColorMatrix matrix={matrix} />
              </Image>
            </Group>
          ))}
        </Canvas>
        <View style={styles.tiles}>
          {FILTERS.map(({ key, label }) => (
            <Pressable
              key={key}
              style={styles.tile}
              onPress={() => onSelect(key)}
              accessibilityRole="button"
              accessibilityLabel={`${label} 필터`}
              accessibilityState={{ selected: key === selected }}
            >
              <View style={[styles.frame, key === selected && styles.selected]} />
              <Text style={[styles.label, key === selected && styles.selectedLabel]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.lg },
  canvas: { position: 'absolute', width: FILTERS.length * STEP, height: TILE },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { width: TILE, alignItems: 'center', gap: space.xs },
  frame: { width: TILE, height: TILE, borderRadius: radius.sm, borderWidth: 2, borderColor: 'transparent' },
  selected: { borderColor: colors.text },
  label: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  selectedLabel: { color: colors.text, fontFamily: fonts.semibold },
});
