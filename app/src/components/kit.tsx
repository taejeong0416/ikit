import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sparkle } from 'lucide-react-native';

import { colors, fonts, fontSize, radius, size, space } from '../theme';

// 탭 화면의 제목 줄과 스크롤 영역. example이면 예시로 채운 화면이라고 알린다
export function TabScreen(props: {
  title: string;
  over?: string;
  right?: ReactNode;
  example?: boolean;
  top?: ReactNode;
  bottom?: ReactNode;
  children: ReactNode;
}) {
  const { title, over, right, example = false, top, bottom, children } = props;
  return (
    <View style={styles.fill}>
      <View style={styles.header}>
        <View style={styles.fill}>
          {over && <Text style={styles.over}>{over}</Text>}
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {example && <Text style={styles.over}>예시로 채운 화면이에요</Text>}
        </View>
        {right}
      </View>
      {top && <View style={styles.top}>{top}</View>}
      <ScrollView style={styles.fill} contentContainerStyle={styles.body}>
        {children}
      </ScrollView>
      {bottom}
    </View>
  );
}

export const Label = ({ children }: { children: ReactNode }) => <Text style={styles.label}>{children}</Text>;

export function Segments<T extends string>(props: {
  items: readonly T[];
  count: (item: T) => number;
  value: T;
  onChange: (item: T) => void;
}) {
  const { items, count, value, onChange } = props;
  return (
    <View style={styles.segments}>
      {items.map((item) => {
        const selected = item === value;
        return (
          <Pressable
            key={item}
            style={[styles.segment, selected && styles.segmentOn]}
            onPress={() => onChange(item)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextOn]}>{`${item} ${count(item)}`}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Dot({ tone, children }: { tone: 'accent' | 'warn' | 'plain'; children: ReactNode }) {
  return (
    <View style={styles.dotRow}>
      <View style={[styles.dot, styles[tone]]} />
      <Text style={styles.dotText}>{children}</Text>
    </View>
  );
}

export function AiLabel({ children }: { children: ReactNode }) {
  return (
    <View style={styles.ai}>
      <Sparkle size={12} color={colors.sub} fill={colors.sub} />
      <Text style={styles.aiText}>{children}</Text>
    </View>
  );
}

export function Draft({ text, lines }: { text: string; lines?: number }) {
  return (
    <View style={styles.draft}>
      <AiLabel>AI가 쓴 초안</AiLabel>
      <Text style={styles.draftText} numberOfLines={lines}>
        {text}
      </Text>
    </View>
  );
}

// 제목과 설명, 오른쪽 버튼으로 된 한 줄
export function Row({ title, sub, action, onPress }: { title: string; sub: string; action?: ReactNode; onPress?: () => void }) {
  const text = (
    <View style={styles.fill}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={styles.sub}>{sub}</Text>
    </View>
  );
  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable style={styles.fill} onPress={onPress} accessibilityRole="button">
          {text}
        </Pressable>
      ) : (
        text
      )}
      {action}
    </View>
  );
}

// 줄 사이에 얇은 선을 넣은 묶음
export function Rows({ children }: { children: ReactNode[] }) {
  return (
    <View style={styles.rows}>
      {children.map((child, i) => (
        <View key={i} style={i > 0 && styles.divided}>
          {child}
        </View>
      ))}
    </View>
  );
}

export const kit = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  cardTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.large },
  strong: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  text: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23 },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  actions: { flexDirection: 'row', gap: space.sm, marginTop: space.xs },
  minor: { flex: 1 },
  major: { flex: 2 },
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    paddingBottom: space.md,
  },
  title: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.display, lineHeight: 36 },
  over: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  top: { paddingHorizontal: space.lg, paddingBottom: space.md },
  body: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xl },
  label: { marginTop: space.sm, color: colors.sub, fontFamily: fonts.semibold, fontSize: fontSize.small },
  segments: { flexDirection: 'row', gap: 2, padding: 2, borderRadius: radius.md, backgroundColor: colors.surface },
  segment: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  segmentOn: { backgroundColor: colors.line },
  segmentText: { color: colors.sub, fontFamily: fonts.semibold, fontSize: fontSize.small },
  segmentTextOn: { color: colors.text },
  dotRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  accent: { backgroundColor: colors.accent },
  warn: { backgroundColor: colors.warn },
  plain: { backgroundColor: colors.text },
  dotText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
  ai: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  aiText: { color: colors.sub, fontFamily: fonts.semibold, fontSize: fontSize.small },
  draft: { gap: space.xs, padding: space.md, borderRadius: radius.md, backgroundColor: colors.raised },
  draftText: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.body, lineHeight: 23 },
  rows: { borderRadius: radius.lg, backgroundColor: colors.surface },
  divided: { borderTopWidth: 1, borderTopColor: colors.hairline },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.hit + space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  rowTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
});
