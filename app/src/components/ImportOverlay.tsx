import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { ImportProgress } from '../editor/useVideoImport';
import { colors, fonts, fontSize, space } from '../theme';

export default function ImportOverlay({ current, total }: ImportProgress) {
  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={colors.text} />
      <Text style={styles.text}>{total === 0 ? '영상 가져오는 중' : `영상 가져오는 중 ${current}/${total}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.lg,
    backgroundColor: colors.bg,
  },
  text: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
});
