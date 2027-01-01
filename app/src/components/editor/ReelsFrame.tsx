import { StyleSheet, Text, View } from 'react-native';
import { Ellipsis, Heart, MessageCircle, Repeat2, Send } from 'lucide-react-native';

import { REELS_COVER } from '../../editor/geometry';
import { colors, fonts, fontSize, radius, space } from '../../theme';

const ICONS = [Heart, MessageCircle, Repeat2, Send, Ellipsis];
const percent = (share: number) => `${share * 100}%` as const;

// 인스타그램이 릴스 위에 덮는 계정 이름과 버튼의 자리. 완성본에는 그리지 않는다
export default function ReelsFrame({ width, under }: { width: number; under: boolean }) {
  const shade = { backgroundColor: under ? UNDER : CLEAR };
  const icon = width * 0.07;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.top, shade, { height: percent(REELS_COVER.top) }]}>
        <Text style={styles.text} numberOfLines={1}>
          {under ? '릴스 버튼에 가릴 수 있어요' : '릴스 버튼 자리'}
        </Text>
      </View>
      <View
        style={[
          styles.side,
          shade,
          {
            top: percent(REELS_COVER.sideFrom),
            bottom: percent(REELS_COVER.bottom),
            width: percent(REELS_COVER.side),
          },
        ]}
      >
        {ICONS.map((Icon, i) => (
          <Icon key={i} size={icon} color={colors.onVideo} />
        ))}
      </View>
      <View style={[styles.bottom, shade, { height: percent(REELS_COVER.bottom) }]}>
        <View style={styles.account}>
          <View style={[styles.line, { width: icon * 1.3, height: icon * 1.3 }]} />
          <View style={[styles.line, { width: '30%', height: 6 }]} />
        </View>
        <View style={[styles.line, { width: '62%', height: 6 }]} />
        <View style={[styles.line, { width: '44%', height: 6 }]} />
      </View>
    </View>
  );
}

const CLEAR = 'rgba(0, 0, 0, 0.32)';
const UNDER = 'rgba(180, 83, 9, 0.45)';

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.onVideo, fontFamily: fonts.semibold, fontSize: fontSize.small },
  side: { position: 'absolute', right: 0, alignItems: 'center', justifyContent: 'space-evenly' },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, gap: space.sm, padding: space.md },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  line: { borderRadius: radius.full, backgroundColor: colors.onVideo, opacity: 0.8 },
});
