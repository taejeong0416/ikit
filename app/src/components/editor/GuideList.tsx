import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, ChevronUp, Circle, CircleCheck } from 'lucide-react-native';

import type { Step } from '../../editor/steps';
import { colors, fonts, fontSize, hand, hitArea, outline, space } from '../../theme';
import Button from '../Button';

const doneOf = (steps: Step[]) => steps.filter((step) => step.done).length;

const Check = ({ done }: { done: boolean }) =>
  done ? <CircleCheck size={22} color={colors.bg} fill={colors.accent} /> : <Circle size={22} color={colors.sub} />;

// 첫 화면 맨 아래의 한 줄. 끝낸 수와 다음 할 일을 보인다
export function GuideBar({ steps, onOpen }: { steps: Step[]; onOpen: () => void }) {
  const done = doneOf(steps);
  const next = steps.find((step) => !step.done);
  return (
    <Pressable
      style={({ pressed }) => [styles.bar, pressed && styles.pressed]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`편집 가이드, ${steps.length}개 중 ${done}개 끝냄, ${next ? `다음은 ${next.title}` : '모두 끝냄'}`}
    >
      <View style={styles.fill}>
        <View style={styles.pips}>
          {steps.map((step, i) => (
            <View key={step.key} style={[styles.pip, i < done && styles.pipDone]} />
          ))}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {next ? next.title : '다 했어요. 이제 내보내면 돼요'}
        </Text>
      </View>
      <ChevronUp size={22} color={colors.text} />
    </Pressable>
  );
}

// 목록을 펼쳤을 때 작은 미리보기 옆에 두는 글
export function GuideHead({ steps, brand, due }: { steps: Step[]; brand?: string; due?: string }) {
  const left = steps.length - doneOf(steps);
  return (
    <View style={styles.head}>
      <Text style={styles.headline}>{left > 0 ? `${left}개만\n더 하면 돼요` : '다 했어요'}</Text>
      {brand && <Text style={styles.sub}>{`예시 협찬, ${brand}\n${due}`}</Text>}
    </View>
  );
}

type ListProps = {
  steps: Step[];
  // 도구를 열지 않고 바로 하는 항목
  instant: { key: string; label: string } | null;
  onInstant: () => void;
  onOpen: (step: Step) => void;
  onToggle: (step: Step) => void;
};

export default function GuideList({ steps, instant, onInstant, onOpen, onToggle }: ListProps) {
  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.list}>
      {steps.map((step) => {
        const { key, title, note, found, done, mode } = step;
        const opens = mode !== 'home';
        return (
          <View key={key} style={styles.row}>
            <Pressable
              style={styles.check}
              onPress={() => onToggle(step)}
              disabled={found}
              accessibilityRole="checkbox"
              accessibilityLabel={title}
              accessibilityState={{ checked: done, disabled: found }}
            >
              <Check done={done} />
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.body, pressed && styles.pressed]}
              onPress={() => (opens ? onOpen(step) : onToggle(step))}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${note}`}
            >
              <View style={styles.fill}>
                <Text style={[styles.title, done && styles.doneTitle]}>{title}</Text>
                <Text style={styles.sub}>{note}</Text>
              </View>
              {opens && instant?.key !== key && <ChevronRight size={20} color={colors.sub} />}
            </Pressable>
            {instant?.key === key && !done && <Button label={instant.label} small onPress={onInstant} />}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    marginTop: space.xs,
    marginBottom: space.md,
    marginHorizontal: space.lg,
    paddingLeft: space.page,
    paddingRight: space.lg,
    ...outline,
    ...hand.card,
  },
  pips: { flexDirection: 'row', gap: space.xs, marginBottom: space.sm },
  pip: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  pipDone: { backgroundColor: colors.accent },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
  doneTitle: { color: colors.sub },
  sub: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  head: { flex: 1, justifyContent: 'flex-end', gap: space.sm, paddingBottom: space.sm },
  headline: { color: colors.text, fontFamily: fonts.heading, fontSize: fontSize.hero, lineHeight: 32 },
  list: { paddingLeft: space.xs, paddingRight: space.lg, paddingBottom: space.lg },
  row: { flexDirection: 'row', alignItems: 'center' },
  check: { ...hitArea, width: 52 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 60, paddingVertical: space.sm },
});
