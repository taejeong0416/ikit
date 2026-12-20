import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, disabledOpacity, fonts, fontSize, space } from '../../theme';
import type { Tool } from './ToolBar';

// 첫 화면 맨 아래의 도구
export default function Dock({ tools }: { tools: Tool[] }) {
  return (
    <View style={styles.root}>
      {tools.map(({ label, icon: Icon, disabled = false, onPress }) => (
        <Pressable
          key={label}
          style={({ pressed }) => [styles.item, (disabled || pressed) && styles.dim]}
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled }}
        >
          <Icon size={24} color={colors.text} />
          <Text style={styles.label} numberOfLines={1}>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', paddingHorizontal: space.sm, paddingBottom: space.xs },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.xs, height: 60 },
  dim: { opacity: disabledOpacity },
  label: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
});
