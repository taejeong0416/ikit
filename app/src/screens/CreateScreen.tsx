import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, Images, MessageCircle, Trash2, type LucideIcon } from 'lucide-react-native';

import Button from '../components/Button';
import { useDialog } from '../components/Dialog';
import { Body, kit, Pic, Row, Screen, Section, Slot } from '../components/kit';
import { MarkedText } from '../components/Marker';
import type { Deal } from '../data/example';
import type { Shoot } from '../data/shoot';
import { countWord } from '../data/suggestions';
import type { ReelSummary } from '../editor/store';
import { formatTime, formatWhen } from '../editor/timeline';
import { colors, hand, hitArea, outline, space } from '../theme';

type Props = {
  // 마감이 가까운 순서
  reels: ReelSummary[];
  shoots: Shoot[];
  // 아직 편집을 시작하지 않은 협찬
  waiting: Deal[];
  // 맨 앞의 릴스에 지켜야 할 마감이 있는지
  urgent: boolean;
  subOf: (reel: ReelSummary) => string | null;
  shootCover: (shoot: Shoot) => string | undefined;
  onNew: () => void;
  onPick: () => void;
  onPlan: () => void;
  onOpen: (reelId: string) => void;
  onOpenShoot: (id: string) => void;
  onEditDeal: (dealId: string) => void;
  onDelete: (id: string) => void;
};

type TileProps = { cover: ReactNode; title: string; sub?: string; onPress: () => void; onDelete?: () => void };

const Trash = ({ name, onPress }: { name: string; onPress: () => void }) => (
  <Pressable
    style={({ pressed }) => [hitArea, styles.trash, pressed && styles.dim]}
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={`${name} 지우기`}
  >
    <View style={styles.trashCircle}>
      <Trash2 size={16} color={colors.onVideo} />
    </View>
  </Pressable>
);

const Tile = ({ cover, title, sub, onPress, onDelete }: TileProps) => (
  <View style={styles.tile}>
    <Pressable style={({ pressed }) => pressed && styles.dim} onPress={onPress} accessibilityRole="button">
      {cover}
      <Body style={kit.strong}>{title}</Body>
      {sub && <Body style={kit.sub}>{sub}</Body>}
    </Pressable>
    {onDelete && <Trash name={title} onPress={onDelete} />}
  </View>
);

const PLAN = { title: '비서와 주제부터 정하기', sub: '주제를 고르면 대본을 써 줄게요' };

export default function CreateScreen(props: Props) {
  const { reels, shoots, waiting, urgent, subOf, shootCover, onNew, onPick, onPlan, onOpen, onOpenShoot, onEditDeal, onDelete } = props;
  const dialog = useDialog();
  const [first, ...rest] = reels;
  const remove = (id: string, name: string) =>
    dialog({
      title: '릴스를 지울까요?',
      body: `${name}에 넣은 내용이 사라져요. 갤러리의 영상은 그대로 있어요.`,
      action: { label: '지우기', onPress: () => onDelete(id) },
    });
  const waitingTiles = waiting.map((deal) => (
    <Tile
      key={deal.id}
      cover={<Slot label="영상 넣기" style={styles.cover} />}
      title={deal.short}
      sub={deal.due}
      onPress={() => onEditDeal(deal.id)}
    />
  ));

  if (reels.length === 0 && shoots.length === 0) {
    return (
      <Screen name="만들기" headline={'찍어 둔 영상으로\n첫 릴스를 만들어요'}>
        <View style={styles.box}>
          <Images size={24} color={colors.text} />
          <Button label="영상 고르기" onPress={onPick} />
          <Text style={kit.sub}>영상과 사진을 10개까지 고를 수 있어요</Text>
        </View>
        <Row left={<MessageCircle size={24} color={colors.text} />} title={PLAN.title} sub={PLAN.sub} onPress={onPlan} />
        {waiting.length > 0 && (
          <>
            <Section>협찬 릴스</Section>
            <View style={styles.grid}>{waitingTiles}</View>
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen name="만들기" headline={`만들던 릴스가\n${countWord(reels.length + shoots.length)} 개 있어요`}>
      {first && (
        <View>
          <Pic cover={first.cover} style={styles.big} />
          <View style={styles.now}>
            <View style={styles.fill}>
              <Body style={kit.title}>{first.name}</Body>
              {urgent ? (
                <View style={styles.due}>
                  <MarkedText style={kit.strong}>{`*${subOf(first)}*`}</MarkedText>
                </View>
              ) : (
                <Body style={kit.sub}>{subOf(first) ?? `${formatTime(first.duration)}, ${formatWhen(first.updatedAt, Date.now())}`}</Body>
              )}
            </View>
            <Button label="이어서 편집" accessibilityLabel={`${first.name} 이어서 편집`} onPress={() => onOpen(first.id)} />
          </View>
          <Trash name={first.name} onPress={() => remove(first.id, first.name)} />
        </View>
      )}
      <Section>내 릴스</Section>
      <View style={styles.grid}>
        <Tile cover={<Slot style={styles.cover} />} title="새 릴스" onPress={onNew} />
        {shoots.map((shoot) => (
          <Tile
            key={shoot.id}
            cover={<Pic cover={shootCover(shoot)} mark="대본" style={styles.cover} />}
            title={shoot.name}
            sub={shoot.media.length > 0 ? `영상 ${shoot.media.length}개` : '영상을 넣어요'}
            onPress={() => onOpenShoot(shoot.id)}
            onDelete={() => remove(shoot.id, shoot.name)}
          />
        ))}
        {waitingTiles}
        {rest.map((reel) => (
          <Tile
            key={reel.id}
            cover={<Pic cover={reel.cover} style={styles.cover} />}
            title={reel.name}
            sub={subOf(reel) ?? formatTime(reel.duration)}
            onPress={() => onOpen(reel.id)}
            onDelete={() => remove(reel.id, reel.name)}
          />
        ))}
      </View>
    </Screen>
  );
}

const Option = ({ icon: Icon, title, sub, onPress }: { icon: LucideIcon; title: string; sub: string; onPress: () => void }) => (
  <Pressable style={({ pressed }) => [styles.option, pressed && styles.dim]} onPress={onPress} accessibilityRole="button">
    <Icon size={24} color={colors.text} />
    <View style={styles.fill}>
      <Body style={kit.title}>{title}</Body>
      <Body style={kit.sub}>{sub}</Body>
    </View>
    <ChevronRight size={22} color={colors.text} />
  </Pressable>
);

export const NewReelScreen = ({ onPick, onPlan, onBack }: { onPick: () => void; onPlan: () => void; onBack: () => void }) => (
  <Screen onBack={onBack} headline={'무엇부터\n시작할까요?'}>
    <View style={styles.options}>
      <Option icon={Images} title="찍어 둔 영상으로 만들기" sub="영상을 고르면 바로 편집해요" onPress={onPick} />
      <Option icon={MessageCircle} title={PLAN.title} sub={PLAN.sub} onPress={onPlan} />
    </View>
  </Screen>
);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dim: { opacity: 0.6 },
  big: { height: 220, marginTop: space.sm, ...hand.card },
  now: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.md },
  due: { alignItems: 'flex-start', marginTop: 2 },
  trash: { position: 'absolute', top: space.xs, right: space.xs },
  trashCircle: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.overlay,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '4%', rowGap: space.lg },
  tile: { width: '30.6%' },
  cover: { height: 120, marginBottom: space.xs },
  box: {
    alignItems: 'center',
    gap: space.lg,
    marginVertical: space.md,
    paddingVertical: space.xl,
    ...hand.card,
    backgroundColor: colors.surface,
  },
  options: { gap: space.md, marginTop: space.page },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.page,
    ...outline,
    ...hand.card,
  },
});
