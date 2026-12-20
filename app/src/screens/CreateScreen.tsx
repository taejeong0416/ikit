import { useState, type ReactNode } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowUp, ChevronRight, Images, Trash2, Video } from 'lucide-react-native';

import Button from '../components/Button';
import { AiLabel, kit, Label, TabScreen } from '../components/kit';
import { useNotReady } from '../components/Toast';
import { DEALS, TOPICS } from '../data/example';
import { deleteReel, type ReelSummary } from '../editor/store';
import { formatTime, formatWhen } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, radius, size, space } from '../theme';

type Props = {
  reels: ReelSummary[];
  onNew: () => void;
  onOpen: (reelId: string) => void;
  onEditDeal: (dealId: string) => void;
  onDeleted: () => void;
};

const SHOWN_REELS = 3;
const OTHERS = ['스토리', '릴스 커버', '대본과 컷 목록', '템플릿'];

function Work(props: { cover: ReactNode; title: string; sub: string; onPress: () => void; children: ReactNode }) {
  const { cover, title, sub, onPress, children } = props;
  return (
    <View style={styles.work}>
      <Pressable style={styles.workMain} onPress={onPress} accessibilityRole="button">
        {cover}
        <View style={styles.fill}>
          <Text style={kit.strong} numberOfLines={1}>
            {title}
          </Text>
          <Text style={kit.sub}>{sub}</Text>
        </View>
      </Pressable>
      {children}
    </View>
  );
}

export default function CreateScreen({ reels, onNew, onOpen, onEditDeal, onDeleted }: Props) {
  const notReady = useNotReady();
  const [all, setAll] = useState(false);
  // 편집을 시작한 협찬은 위의 릴스로 나온다
  const waiting = DEALS.filter((deal) => deal.stage === '제작' && !reels.some((reel) => reel.dealId === deal.id));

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
    <TabScreen
      title="만들기"
      bottom={
        <Pressable
          style={styles.composer}
          onPress={notReady}
          accessibilityRole="button"
          accessibilityLabel="말로 만들기"
        >
          <Text style={[kit.sub, styles.fill]}>카페 협찬 스토리 3장 만들어줘</Text>
          <View style={styles.send}>
            <ArrowUp size={20} color={colors.sub} />
          </View>
        </Pressable>
      }
    >
      <Button label="새 릴스 편집" onPress={onNew} />

      <View>
        <Label>이어서 할 일</Label>
        {(all ? reels : reels.slice(0, SHOWN_REELS)).map((reel) => (
          <Work
            key={reel.id}
            cover={<Image source={{ uri: reel.cover }} style={styles.cover} resizeMethod="resize" />}
            title={reel.name}
            sub={`${formatTime(reel.duration)}, ${formatWhen(reel.updatedAt, Date.now())}`}
            onPress={() => onOpen(reel.id)}
          >
            <Pressable
              style={hitArea}
              onPress={() => confirmDelete(reel)}
              accessibilityRole="button"
              accessibilityLabel={`${reel.name} 지우기`}
            >
              <Trash2 size={20} color={colors.sub} />
            </Pressable>
            <Button
              label="이어서"
              small
              kind="outline"
              accessibilityLabel={`${reel.name} 이어서 편집`}
              onPress={() => onOpen(reel.id)}
            />
          </Work>
        ))}
        {reels.length > SHOWN_REELS && (
          <View style={styles.more}>
            <Button
              label={all ? '접기' : `릴스 ${reels.length}개 모두 보기`}
              small
              kind="text"
              onPress={() => setAll(!all)}
            />
          </View>
        )}
        {waiting.map((deal) => {
          const reel = deal.reelGuide !== undefined;
          const Icon = reel ? Video : Images;
          const press = reel ? () => onEditDeal(deal.id) : notReady;
          return (
            <Work
              key={deal.id}
              cover={
                <View style={[styles.cover, styles.noCover]}>
                  <Icon size={20} color={colors.sub} />
                </View>
              }
              title={`${deal.brand} ${reel ? '릴스' : '스토리 3장'}`}
              sub={`예시, ${deal.due}`}
              onPress={press}
            >
              <Button
                label={reel ? '영상 고르기' : '이어서'}
                small
                kind="outline"
                accessibilityLabel={`${deal.brand} ${reel ? '릴스 영상 고르기' : '스토리 이어서'}`}
                onPress={press}
              />
            </Work>
          );
        })}
      </View>

      <View style={kit.card}>
        <AiLabel>다음 기획 제안, 예시</AiLabel>
        <Text style={kit.text}>
          어제 수납 전후 릴스의 저장이 평소의 2.1배였어요. 같은 구성으로 만들어 볼 만한 주제예요.
        </Text>
        <View>
          {TOPICS.map((topic) => (
            <Pressable key={topic} style={styles.topic} onPress={notReady} accessibilityRole="button">
              <Text style={kit.strong}>{topic}</Text>
              <ChevronRight size={20} color={colors.sub} />
            </Pressable>
          ))}
        </View>
      </View>

      <Label>준비 중인 만들기</Label>
      <View style={styles.grid}>
        {OTHERS.map((name) => (
          <Pressable key={name} style={styles.other} onPress={notReady} accessibilityRole="button">
            <Text style={styles.otherText}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  work: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  workMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  cover: { width: 44, height: 56, borderRadius: radius.sm, backgroundColor: colors.raised },
  noCover: { alignItems: 'center', justifyContent: 'center' },
  more: { alignItems: 'center', paddingVertical: space.sm },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: size.hit,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  other: {
    flexBasis: '48%',
    flexGrow: 1,
    height: size.hit,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  otherText: { color: colors.sub, fontFamily: fonts.semibold, fontSize: fontSize.body },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: space.md,
    marginVertical: space.sm,
    padding: space.xs,
    paddingLeft: space.lg,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  send: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.line,
  },
});
