import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { WAVE_RATE } from '../../editor/sounds';
import { colors } from '../../theme';

// 긴 소리를 그림 하나로 그리면 안드로이드에서 큰 bitmap이 필요해 나눠 그린다
const CHUNK = 300;
const BAR = 2;
const GAP = 2;

type Props = { wave: number[]; from: number; seconds: number; scale: number; height: number };

// 파일의 from(초)부터 seconds(초) 동안의 파형
export default memo(function Waveform({ wave, from, seconds, scale, height }: Props) {
  const width = seconds * scale;
  const step = BAR + GAP;
  const peakAt = (x: number) => {
    const first = Math.floor((from + x / scale) * WAVE_RATE);
    const last = Math.max(first + 1, Math.floor((from + (x + step) / scale) * WAVE_RATE));
    return Math.max(0, ...wave.slice(first, last));
  };
  const chunks = Array.from({ length: Math.ceil(width / CHUNK) }, (_, i) => {
    const bars = Math.ceil(Math.min(CHUNK, width - i * CHUNK) / step);
    return Array.from({ length: bars }, (_, k) => {
      const bar = Math.max(1, (peakAt(i * CHUNK + k * step) / 100) * height);
      return `M${k * step + BAR / 2} ${(height - bar) / 2}v${bar}`;
    }).join('');
  });
  return (
    <View style={{ flexDirection: 'row', width, height }}>
      {chunks.map((path, i) => (
        <Svg key={i} width={CHUNK} height={height}>
          <Path d={path} stroke={colors.line} strokeWidth={BAR} />
        </Svg>
      ))}
    </View>
  );
});
