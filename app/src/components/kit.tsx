import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, Plus, type LucideIcon } from 'lucide-react-native';

import type { Cover } from '../data/covers';
import { toDisplayText } from '../text/wordJoiner';
import { colors, fonts, fontSize, hand, hitArea, outline, size, space } from '../theme';
import { MarkedText } from './Marker';
import Press from './Press';
import { Entrance, Rise, Rises } from './Rise';

export const Back = ({ onPress }: { onPress: () => void }) => (
  <Pressable style={hitArea} onPress={onPress} accessibilityRole="button" accessibilityLabel="뒤로">
    <ChevronLeft size={26} color={colors.text} />
  </Pressable>
);

type ScreenProps = {
  // 탭 이름. 뒤로 가는 화면에는 없다
  name?: string;
  onBack?: () => void;
  headline?: string;
  // 이름과 제목 사이에 놓는 것
  above?: ReactNode;
  // 맨 아래에 붙는 버튼
  footer?: ReactNode;
  children: ReactNode;
};

export function Screen({ name, onBack, headline, above, footer, children }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <Entrance>
      {/* 안에서 연 창의 버튼이 키보드가 떠 있어도 한 번에 눌리게 한다 */}
      <ScrollView style={styles.fill} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Rises>
          <View style={styles.top}>
            {onBack ? (
              <View style={styles.back}>
                <Back onPress={onBack} />
              </View>
            ) : (
              <Text style={styles.name}>{name}</Text>
            )}
          </View>
          {above}
          {headline && <MarkedText style={kit.headline}>{headline}</MarkedText>}
          {children}
        </Rises>
      </ScrollView>
      {footer && (
        <Rise order={Infinity} style={[styles.footer, { paddingBottom: space.md + insets.bottom }]}>
          {footer}
        </Rise>
      )}
    </Entrance>
  );
}

export const Section = ({ children }: { children: ReactNode }) => (
  <Text style={styles.section} accessibilityRole="header">
    {children}
  </Text>
);

type PicProps = { cover?: Cover; mark?: string; icon?: LucideIcon; style?: StyleProp<ViewStyle> };

// 릴스 표지. 표지가 없으면 짧은 글이나 아이콘을 둔다
export const Pic = ({ cover, mark, icon: Icon, style }: PicProps) => (
  <View style={[styles.pic, style]}>
    {cover ? (
      <Image source={typeof cover === 'number' ? cover : { uri: cover }} style={styles.cover} resizeMethod="resize" />
    ) : mark ? (
      <Text style={styles.picText} numberOfLines={1} adjustsFontSizeToFit>
        {mark}
      </Text>
    ) : (
      Icon && <Icon size={24} color={colors.text} />
    )}
  </View>
);

type RowProps = { left?: ReactNode; title: string; sub?: string; right?: string; onPress?: () => void };

export function Row({ left, title, sub, right, onPress }: RowProps) {
  return (
    <Press
      card
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      {left}
      <View style={styles.fill}>
        <Body style={styles.rowTitle}>{title}</Body>
        {sub && <Body style={kit.sub}>{sub}</Body>}
      </View>
      {right && <Text style={kit.strong}>{right}</Text>}
      {onPress && <ChevronRight size={22} color={colors.text} />}
    </Press>
  );
}

export const CheckLine = ({ icon: Icon, strong = false, dim = false, children }: { icon: LucideIcon; strong?: boolean; dim?: boolean; children: string }) => (
  <View style={styles.check}>
    <Icon size={24} color={dim ? colors.sub : colors.text} />
    <View style={styles.fill}>
      <Body style={[strong && kit.strong, dim && styles.dimText]}>{children}</Body>
    </View>
  </View>
);

// 일의 단계. now까지 칠한다
export const Flow = ({ steps, now }: { steps: string[]; now: number }) => (
  <View style={styles.flow} accessible accessibilityLabel={`${steps.length}단계 가운데 ${steps[now]}`}>
    {steps.map((step, i) => (
      <View key={step} style={styles.fill}>
        <View style={[styles.flowBar, i <= now && styles.flowOn]} />
        <Text style={[kit.sub, i === now && styles.flowNow]}>{step}</Text>
      </View>
    ))}
  </View>
);

// 점선 칸. 아직 없는 영상 자리에 둔다
export const Slot = ({ label, style }: { label?: string; style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.slot, style]}>
    <Plus size={24} color={colors.text} />
    {label && <Text style={kit.sub}>{label}</Text>}
  </View>
);

// 여러 줄 글. 어절 중간에서 줄을 바꾸지 않는다
export const Body = ({ style, children }: { style?: StyleProp<TextStyle>; children: string }) => (
  <Text style={[kit.text, style]} accessibilityLabel={children}>
    {toDisplayText(children)}
  </Text>
);

// 받은 말은 왼쪽에, 내가 보낼 답장은 오른쪽에 둔다
export function Bubble({ mine = false, children }: { mine?: boolean; children: string }) {
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
      <Body>{children}</Body>
    </View>
  );
}

export const kit = StyleSheet.create({
  strong: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23 },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large, lineHeight: 24 },
  headline: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.display, lineHeight: 38 },
  right: { alignSelf: 'flex-end' },
  card: { ...outline, ...hand.card, backgroundColor: colors.bg },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  body: { paddingHorizontal: space.page, paddingBottom: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 52 },
  back: { marginLeft: -space.md },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md },
  section: {
    marginTop: space.page,
    marginBottom: space.sm,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: fontSize.large,
    lineHeight: 24,
  },
  pic: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...hand.button, backgroundColor: colors.raised },
  // 앱에 든 사진은 크기를 적지 않으면 원래 크기로 그려진다
  cover: { position: 'absolute', width: '100%', height: '100%' },
  picText: { paddingHorizontal: space.xs, color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 68, paddingVertical: space.sm },
  rowTitle: { lineHeight: 22 },
  check: { flexDirection: 'row', gap: space.md, paddingVertical: space.sm },
  dimText: { color: colors.sub },
  flow: { flexDirection: 'row', gap: space.xs },
  flowBar: { height: 4, marginBottom: space.sm, borderRadius: 2, backgroundColor: colors.line },
  flowOn: { backgroundColor: colors.accent },
  flowNow: { color: colors.text, fontFamily: fonts.semibold },
  slot: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    ...hand.button,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.sub,
  },
  bubble: { maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, ...hand.button },
  theirs: { alignSelf: 'flex-start', borderBottomLeftRadius: space.xs, backgroundColor: colors.surface },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: space.xs, ...outline },
});
