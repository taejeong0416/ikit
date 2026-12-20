import type { ReactNode } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Plus, Trash2 } from 'lucide-react-native';

import Button from '../components/Button';
import { kit, Mark, Section, TabScreen } from '../components/kit';
import { dealOf, DEALS, TOPICS } from '../data/example';
import { deleteReel, type ReelSummary } from '../editor/store';
import { formatTime, formatWhen } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../theme';

type Props = {
  reels: ReelSummary[];
  onNew: (name?: string) => void;
  onOpen: (reelId: string) => void;
  onEditDeal: (dealId: string) => void;
  onDeleted: () => void;
};

function Tile(props: { title: string; sub: string; cover: ReactNode; onPress: () => void; onDelete?: () => void }) {
  const { title, sub, cover, onPress, onDelete } = props;
  return (
    <View style={styles.tile}>
      <Pressable
        style={({ pressed }) => pressed && styles.pressed}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${sub}`}
      >
        <View style={styles.cover}>{cover}</View>
        <Text style={[kit.strong, styles.name]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={kit.sub} numberOfLines={1}>
          {sub}
        </Text>
      </Pressable>
      {onDelete && <Trash name={title} onPress={onDelete} />}
    </View>
  );
}

// 카드 오른쪽 위에 놓는 지우기 버튼
const Trash = ({ name, onPress }: { name: string; onPress: () => void }) => (
  <Pressable
    style={({ pressed }) => [styles.trash, pressed && styles.pressed]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${name} 지우기`}
  >
    <View style={styles.trashCircle}>
      <Trash2 size={16} color={colors.text} />
    </View>
  </Pressable>
);

export default function CreateScreen({ reels, onNew, onOpen, onEditDeal, onDeleted }: Props) {
  // 가장 최근에 고친 릴스를 크게 둔다
  const [recent, ...rest] = reels;
  const due = dealOf(recent?.dealId ?? null)?.due;
  // 편집을 시작한 협찬은 내 릴스로 나온다
  const waiting = DEALS.filter((deal) => deal.reelGuide && !reels.some((reel) => reel.dealId === deal.id));

  const confirmDelete = (reel: ReelSummary) =>
    Alert.alert('릴스를 지울까요?', `${reel.name}의 편집 내용이 사라져요. 갤러리의 영상은 그대로 있어요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          deleteReel(reel.id);
          onDeleted();
        },
      },
    ]);

  return (
    <TabScreen name="만들기" headline={recent ? '만들던 릴스를\n이어서 만들어요' : '찍어 둔 영상으로\n릴스를 만들어요'}>
      {recent && (
        <View style={styles.recent}>
          <Image source={{ uri: recent.cover }} style={styles.fill} resizeMethod="resize" />
          <View style={styles.foot}>
            <View style={styles.fill}>
              <Text style={styles.recentName} numberOfLines={1}>
                {recent.name}
              </Text>
              <Text style={styles.recentSub} numberOfLines={1}>
                {due ?? `${formatTime(recent.duration)}, ${formatWhen(recent.updatedAt, Date.now())}`}
              </Text>
            </View>
            <Button label="이어서 편집" accessibilityLabel={`${recent.name} 이어서 편집`} onPress={() => onOpen(recent.id)} />
          </View>
          <Trash name={recent.name} onPress={() => confirmDelete(recent)} />
        </View>
      )}
      <View style={styles.grid}>
        <View style={styles.tile}>
          <Pressable
            style={({ pressed }) => [styles.cover, styles.create, !recent && styles.first, pressed && styles.pressed]}
            onPress={() => onNew()}
            accessibilityRole="button"
            accessibilityLabel="새 릴스 만들기"
          >
            <Plus size={28} color={colors.text} />
            <Text style={styles.createText}>{'새 릴스\n만들기'}</Text>
          </Pressable>
        </View>
        {waiting.map((deal) => (
          <Tile
            key={deal.id}
            title={`${deal.brand} 릴스`}
            sub={deal.due}
            cover={
              <View style={styles.empty}>
                <Mark>{deal.brand[0]}</Mark>
                <Text style={kit.sub}>예시 협찬</Text>
              </View>
            }
            onPress={() => onEditDeal(deal.id)}
          />
        ))}
        {rest.map((reel) => (
          <Tile
            key={reel.id}
            title={reel.name}
            sub={formatTime(reel.duration)}
            cover={<Image source={{ uri: reel.cover }} style={styles.fill} resizeMethod="resize" />}
            onPress={() => onOpen(reel.id)}
            onDelete={() => confirmDelete(reel)}
          />
        ))}
      </View>

      <Section>이런 주제는 어때요?</Section>
      <Text style={kit.sub}>저장이 많았던 수납 릴스와 비슷한 예시 주제예요.</Text>
      {TOPICS.map((topic) => (
        <Pressable key={topic} style={styles.topic} onPress={() => onNew(topic)} accessibilityRole="button">
          <Text style={kit.strong}>{topic}</Text>
          <ChevronRight size={20} color={colors.sub} />
        </Pressable>
      ))}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  recent: {
    height: 380,
    marginTop: space.page,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.raised,
  },
  foot: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    backgroundColor: 'rgba(10, 10, 10, 0.8)',
  },
  recentName: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.large, lineHeight: 24 },
  recentSub: { color: colors.text, fontFamily: fonts.regular, fontSize: fontSize.small, lineHeight: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.sm, rowGap: space.lg, marginTop: space.lg },
  tile: { width: '31.6%' },
  cover: { aspectRatio: 2 / 3, overflow: 'hidden', borderRadius: radius.md, backgroundColor: colors.raised },
  create: { justifyContent: 'space-between', padding: space.md },
  // 이어서 만들 릴스가 없으면 새 릴스가 가장 중요한 일이다
  first: { backgroundColor: colors.accent },
  createText: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body, lineHeight: 22 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  name: { marginTop: space.sm },
  trash: { ...hitArea, position: 'absolute', top: 0, right: 0 },
  trashCircle: { padding: space.sm, borderRadius: radius.full, backgroundColor: colors.overlay },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: size.hit,
  },
});
