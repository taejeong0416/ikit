import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Deal } from '../../data/example';
import { checkGuide, type Guide } from '../../data/guide';
import type { Project } from '../../editor/project';
import { colors, fonts, fontSize, radius, size, space } from '../../theme';
import Button from '../Button';
import { Dot, kit } from '../kit';

type Props = { deal: Deal; guide: Guide; project: Project; onClose: () => void };

export default function GuideSheet({ deal, guide, project, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { phrases, banned } = checkGuide(guide, project);
  const lines = [
    ...phrases.map(({ text, found }) => ({
      label: '필수 문구',
      text,
      warn: !found,
      result: found ? '자막에 있어요' : '자막에 없어요',
    })),
    ...banned.map(({ text, found }) => ({
      label: '금지 표현',
      text,
      warn: found,
      result: found ? '자막에 있어요' : '없어요',
    })),
    ...guide.scenes.map((text) => ({ label: '필수 장면', text, warn: false, result: null })),
    { label: '광고 표시', text: '게시할 때 캡션 첫 줄에 적어요', warn: false, result: null },
  ];
  return (
    <View style={styles.root}>
      <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel="가이드 닫기" />
      <View style={[styles.sheet, { paddingBottom: space.lg + insets.bottom }]}>
        <Text style={styles.title}>{`${deal.brand} 협찬 가이드`}</Text>
        <Text style={kit.sub}>{`예시, ${deal.due}`}</Text>
        <View style={styles.lines}>
          {lines.map(({ label, text, warn, result }, i) => (
            <View key={label + text} style={[styles.line, i > 0 && styles.divided]}>
              <View style={styles.fill}>
                <Text style={kit.sub}>{label}</Text>
                <Text style={kit.strong}>{text}</Text>
              </View>
              {result && <Dot tone={warn ? 'warn' : 'plain'}>{result}</Dot>}
            </View>
          ))}
        </View>
        <Button label="편집으로 돌아가기" kind="secondary" onPress={onClose} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    padding: space.lg,
    paddingTop: space.xl,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  lines: { marginVertical: space.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.hit + space.sm },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
});
