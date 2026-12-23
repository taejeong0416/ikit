import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';

const LINE = 'M2 7C24 3 60 2 98 5C70 5 42 7 22 10';
const RING = 'M30 6C14 1 4 14 4 31C4 47 13 56 24 55C37 54 43 43 42 28C41 13 33 4 20 6';

function Stroke({ path, box, style }: { path: string; box: string; style: StyleProp<ViewStyle> }) {
  return (
    <View style={style} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={box} preserveAspectRatio="none">
        <Path
          d={path}
          fill="none"
          stroke={colors.accent}
          strokeWidth={3}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </Svg>
    </View>
  );
}

// 별표로 감싼 말에 손으로 그은 밑줄을 친다
export function MarkedText({ style, center, children }: { style: StyleProp<TextStyle>; center?: boolean; children: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={children.replaceAll('*', '')}>
      {children.split('\n').map((line, i) => (
        <View key={i} style={[styles.line, center && styles.center]}>
          {line.split('*').map((part, k) => {
            // 조각 끝의 빈칸은 너비에 들어가지 않는다
            const text = <Text style={style}>{part.replaceAll(' ', '\u00A0')}</Text>;
            if (part === '') return null;
            return (
              <View key={k}>
                {k % 2 === 1 && <Stroke path={LINE} box="0 0 102 13" style={styles.under} />}
                {text}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// 감싼 칸을 손으로 그린 동그라미로 두른다
export const Ring = () => <Stroke path={RING} box="0 0 46 60" style={StyleSheet.absoluteFill} />;

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap' },
  center: { justifyContent: 'center' },
  under: { position: 'absolute', left: -4, right: -6, bottom: -5, height: 10 },
});
