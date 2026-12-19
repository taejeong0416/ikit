import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, space } from '../theme';

export default function ImportOverlay({ current, total }: { current: number; total: number }) {
  return (
    <View style={styles.root}>
      <ActivityIndicator size="large" color={colors.text} />
      <Text style={styles.text}>{`영상 가져오는 중 ${current}/${total}`}</Text>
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
