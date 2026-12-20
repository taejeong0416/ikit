import type { ReactNode } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Plus, Trash2 } from 'lucide-react-native';

import { kit, Mark, Section, TabScreen } from '../components/kit';
import { DEALS, TOPICS } from '../data/example';
import { deleteReel, type ReelSummary } from '../editor/store';
import { formatTime, formatWhen } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, size, space } from '../theme';

type Props = {
  reels: ReelSummary[];
  onNew: (name?: string) => void;
  onOpen: (reelId: string) => void;
  onEditDeal: (dealId: string) => void;
  onDeleted: () => void;
};

function Tile(props: { title: string; sub: string; cover: ReactNode; onPress: () => void; children?: ReactNode }) {
  const { title, sub, cover, onPress, children } = props;
  return (
    <View style={styles.tile}>
      <Pressable
        style={({ pressed }) => pressed && styles.pressed}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${sub}`}
      >
        <View style={styles.cover}>{cover}</View>
      </Pressable>
      <View style={styles.caption}>
        <View style={styles.fill}>
          <Text style={kit.strong} numberOfLines={1}>
            {title}
          </Text>
          <Text style={kit.sub}>{sub}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

export default function CreateScreen({ reels, onNew, onOpen, onEditDeal, onDeleted }: Props) {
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
    <TabScreen name="만들기" headline={'찍어 둔 영상으로\n릴스를 만들어요'}>
      <View style={styles.grid}>
        <View style={styles.tile}>
          <Pressable
            style={({ pressed }) => [styles.cover, styles.create, pressed && styles.pressed]}
            onPress={() => onNew()}
            accessibilityRole="button"
            accessibilityLabel="새 릴스 만들기"
          >
            <Plus size={32} color={colors.onAccent} />
            <Text style={styles.createText}>{'새 릴스\n만들기'}</Text>
          </Pressable>
        </View>
        {waiting.map((deal) => (
          <Tile
            key={deal.id}
            title={`${deal.brand} 릴스`}
            sub={`예시 협찬, ${deal.due}`}
            cover={
              <View style={styles.empty}>
                <Mark>{deal.brand[0]}</Mark>
                <Text style={kit.sub}>영상 고르기</Text>
              </View>
            }
            onPress={() => onEditDeal(deal.id)}
          />
        ))}
        {reels.map((reel) => (
          <Tile
            key={reel.id}
            title={reel.name}
            sub={`${formatTime(reel.duration)}, ${formatWhen(reel.updatedAt, Date.now())}`}
            cover={<Image source={{ uri: reel.cover }} style={styles.fill} resizeMethod="resize" />}
            onPress={() => onOpen(reel.id)}
          >
            <Pressable
              style={[hitArea, styles.trash]}
              onPress={() => confirmDelete(reel)}
              accessibilityRole="button"
              accessibilityLabel={`${reel.name} 지우기`}
            >
              <Trash2 size={18} color={colors.sub} />
            </Pressable>
          </Tile>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: space.page },
  tile: { width: '48%', marginBottom: space.lg },
  cover: { aspectRatio: 3 / 4, overflow: 'hidden', borderRadius: 18, backgroundColor: colors.raised },
  create: { justifyContent: 'space-between', padding: space.lg, backgroundColor: colors.accent },
  createText: { color: colors.onAccent, fontFamily: fonts.heading, fontSize: fontSize.title, lineHeight: 27 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  caption: { flexDirection: 'row', alignItems: 'center', marginTop: space.xs },
  trash: { marginRight: -space.md },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: size.hit,
  },
});
