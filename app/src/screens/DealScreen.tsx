import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';

import Button from '../components/Button';
import { Dot, Draft, kit, Label } from '../components/kit';
import { useNotReady } from '../components/Toast';
import type { Deal } from '../data/example';
import { colors, fonts, fontSize, hitArea, size, space } from '../theme';

type Line = { label: string; value: string; missing?: boolean };

function Table({ lines }: { lines: Line[] }) {
  return (
    <View style={[kit.card, styles.table]}>
      {lines.map(({ label, value, missing }, i) => (
        <View key={label} style={[styles.line, i > 0 && styles.divided]}>
          <Text style={[kit.sub, styles.key]}>{label}</Text>
          {missing ? <Dot tone="warn">{value}</Dot> : <Text style={[kit.strong, styles.fill]}>{value}</Text>}
        </View>
      ))}
    </View>
  );
}

type Props = { deal: Deal; hasReel: boolean; onEdit: () => void; onBack: () => void };

export default function DealScreen({ deal, hasReel, onEdit, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const notReady = useNotReady();
  const guide = deal.reelGuide;
  return (
    <View style={styles.fill}>
      <View style={styles.bar}>
        <Pressable style={hitArea} onPress={onBack} accessibilityRole="button" accessibilityLabel="뒤로">
          <ChevronLeft size={28} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[styles.body, { paddingBottom: space.xl + (guide || deal.draft ? 0 : insets.bottom) }]}
      >
        <View>
          <Text style={kit.sub}>{`${deal.stage} 단계, ${deal.source}`}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {deal.brand}
          </Text>
          <Text style={kit.sub}>예시로 채운 화면이에요</Text>
        </View>

        <Table lines={deal.conditions} />

        {guide && (
          <>
            <Label>협찬 가이드</Label>
            <Table
              lines={[
                { label: '필수 문구', value: guide.phrases.join(', ') },
                { label: '필수 장면', value: guide.scenes.join(', ') },
                { label: '금지 표현', value: guide.banned.join(', ') },
              ]}
            />
          </>
        )}

        {deal.original && (
          <>
            <Label>받은 원문</Label>
            <Text style={kit.text}>{deal.original}</Text>
          </>
        )}
        {deal.draft && <Draft text={deal.draft} />}
      </ScrollView>

      {(guide || deal.draft) && (
        <View style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>
          {guide ? (
            <View style={styles.fill}>
              <Button label={hasReel ? '릴스 이어서 편집' : '릴스 편집 시작'} onPress={onEdit} />
            </View>
          ) : (
            <>
              <View style={kit.minor}>
                <Button label="고치기" kind="outline" onPress={notReady} />
              </View>
              <View style={kit.major}>
                <Button label="이대로 보내기" onPress={notReady} />
              </View>
            </>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: { height: size.topBar, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: space.xs },
  body: { gap: space.md, paddingHorizontal: space.lg },
  title: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.display, lineHeight: 36 },
  table: { gap: 0, paddingVertical: space.xs },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: size.hit },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  key: { width: 112 },
  footer: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
});
