import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Circle, CircleCheck, Play } from 'lucide-react-native';

import { chosenOf, pauseKey, savedOf, type Pause } from '../../editor/pauses';
import { clipRanges, thumbAt, type Clip, type Project } from '../../editor/project';
import { PAUSES, type Span } from '../../editor/silence';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../../theme';
import Button from '../Button';

const formatTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const Check = ({ on }: { on: boolean }) =>
  on ? <CircleCheck size={22} color={colors.bg} fill={colors.accent} /> : <Circle size={22} color={colors.sub} />;

type Props = {
  project: Project;
  // 찾는 동안에는 null이다
  pauses: Pause[] | null;
  skipped: string[];
  shortest: number;
  thumbUri: (name: string) => string;
  onShortest: (seconds: number) => void;
  onSkip: (skipped: string[]) => void;
  // 릴스의 시각
  onPlay: (time: number) => void;
  onCut: (chosen: Pause[]) => void;
};

// 모든 컷의 쉬는 곳을 모아 보고 지울 곳을 고른다
export default function PauseList(props: Props) {
  const { project, pauses, skipped, shortest, thumbUri, onShortest, onSkip, onPlay, onCut } = props;
  const all = pauses ?? [];
  const chosen = chosenOf(all, skipped);
  const { count, seconds } = savedOf(chosen);
  const keys = all.flatMap(({ clip, cuts }) => cuts.map((cut) => pauseKey(clip, cut)));
  const whole = keys.length > 0 && count === savedOf(all).count;
  const ranges = clipRanges(project);
  const others = skipped.filter((key) => !keys.includes(key));

  const row = (clip: Clip, start: number, cut: Span) => {
    const key = pauseKey(clip, cut);
    const on = !skipped.includes(key);
    const at = start + (cut.start - clip.start) / clip.speed;
    const length = `${((cut.end - cut.start) / clip.speed).toFixed(1)}초 줄어요`;
    return (
      <View key={key} style={styles.row}>
        <Pressable
          style={styles.check}
          onPress={() => onSkip(on ? [...skipped, key] : skipped.filter((one) => one !== key))}
          accessibilityRole="checkbox"
          accessibilityLabel={`${formatTime(at)}에 쉬는 곳 지우기, ${length}`}
          accessibilityState={{ checked: on }}
        >
          <Check on={on} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.spot, pressed && styles.pressed]}
          onPress={() => onPlay(at)}
          accessibilityRole="button"
          accessibilityLabel={`${formatTime(at)} 앞에서 재생`}
        >
          <Text style={[styles.time, !on && styles.off]}>{formatTime(at)}</Text>
          <Text style={styles.length}>{length}</Text>
          <Play size={18} color={colors.text} fill={colors.text} />
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={styles.chips}>
        {PAUSES.map((value) => (
          <Pressable
            key={value}
            style={[styles.chip, value === shortest && styles.chipOn]}
            hitSlop={(size.hit - CHIP_HEIGHT) / 2}
            onPress={() => onShortest(value)}
            accessibilityRole="button"
            accessibilityState={{ selected: value === shortest }}
          >
            <Text style={[styles.chipText, value === shortest && styles.chipTextOn]}>{`${value}초 이상`}</Text>
          </Pressable>
        ))}
      </View>
      {keys.length > 0 ? (
        <ScrollView style={styles.fill} contentContainerStyle={styles.list}>
          <Pressable
            style={styles.row}
            onPress={() => onSkip(whole ? [...others, ...keys] : others)}
            accessibilityRole="checkbox"
            accessibilityLabel="전체 선택"
            accessibilityState={{ checked: whole }}
          >
            <View style={styles.check}>
              <Check on={whole} />
            </View>
            <Text style={styles.title}>전체 선택</Text>
          </Pressable>
          {all.map(({ clip, cuts }) => {
            const index = project.clips.findIndex((one) => one.id === clip.id);
            const media = project.media.find((m) => m.id === clip.mediaId)!;
            return (
              <View key={clip.id}>
                <View style={styles.head}>
                  <Image source={{ uri: thumbUri(thumbAt(media, clip.start)) }} style={styles.thumb} resizeMethod="resize" />
                  <Text style={styles.title}>{`컷 ${index + 1}`}</Text>
                </View>
                {cuts.map((cut) => row(clip, ranges[index].start, cut))}
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.empty}>
          {pauses === null ? (
            <ActivityIndicator color={colors.text} accessibilityLabel="쉬는 곳을 찾고 있어요" />
          ) : (
            <Text style={styles.length}>{`${shortest}초 넘게 쉬는 곳을 찾지 못했어요`}</Text>
          )}
        </View>
      )}
      <View style={styles.action}>
        <Button
          label={count > 0 ? `${count}군데 지우고 ${seconds.toFixed(1)}초 줄이기` : '지울 곳을 골라 주세요'}
          disabled={count === 0}
          onPress={() => onCut(chosen)}
        />
      </View>
    </View>
  );
}

const CHIP_HEIGHT = 36;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  root: { flex: 1.7 },
  chips: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.xs },
  chip: { height: CHIP_HEIGHT, justifyContent: 'center', paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.high },
  chipOn: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.small },
  chipTextOn: { color: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: size.hit, paddingHorizontal: space.xs },
  check: { ...hitArea, width: 52 },
  title: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  list: { paddingBottom: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm, paddingHorizontal: space.lg },
  thumb: { width: 30, height: 40, borderRadius: space.sm, backgroundColor: colors.raised },
  spot: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: size.hit, paddingRight: space.md },
  time: { minWidth: 36, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, fontVariant: ['tabular-nums'] },
  off: { color: colors.sub },
  length: { flexGrow: 1, color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.body },
  empty: { flex: 1, justifyContent: 'center', paddingHorizontal: space.lg },
  action: { paddingHorizontal: space.lg, paddingVertical: space.md },
});
