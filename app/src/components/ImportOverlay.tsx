import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, fontSize, radius, space } from '../theme';

// 화면을 누르지 못하게 덮고 하는 일을 알린다
export default function ImportOverlay({ text }: { text: string }) {
  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <View style={styles.card}>
        <ActivityIndicator color={colors.text} />
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.lg,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    backgroundColor: colors.high,
  },
  text: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
});
