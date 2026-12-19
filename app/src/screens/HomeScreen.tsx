import { useEffect, useState } from 'react';
import { Alert, BackHandler, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';

import Button from '../components/Button';
import ImportOverlay from '../components/ImportOverlay';
import SetupSheet from '../components/SetupSheet';
import { importVideos, pickVideos } from '../editor/importMedia';
import { createProject, newId, type Media } from '../editor/project';
import { deleteReel, listReels, reelFile, saveReel, type ReelSummary } from '../editor/store';
import { formatTime, formatWhen } from '../editor/timeline';
import { colors, fonts, fontSize, hitArea, radius, space } from '../theme';

type Draft = { reelId: string; media: Media[]; skipped: number };

export default function HomeScreen({ onOpen }: { onOpen: (reelId: string) => void }) {
  const [reels, setReels] = useState(listReels);
  const [importing, setImporting] = useState<{ current: number; total: number } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  const closeDraft = () => {
    if (draft) deleteReel(draft.reelId);
    setDraft(null);
  };

  useEffect(() => {
    if (!draft) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDraft();
      return true;
    });
    return () => subscription.remove();
  });

  const startNew = async () => {
    const assets = await pickVideos();
    if (assets.length === 0) return;
    const reelId = newId('r');
    setImporting({ current: 1, total: assets.length });
    const media = await importVideos(reelId, assets, (current) => setImporting({ current, total: assets.length }));
    setImporting(null);
    if (media.length === 0) {
      deleteReel(reelId);
      Alert.alert('열 수 있는 영상이 없어요', '다른 영상을 골라 주세요.');
      return;
    }
    setDraft({ reelId, media, skipped: assets.length - media.length });
  };

  const start = (brand: string | null) => {
    if (!draft) return;
    saveReel(createProject(draft.reelId, draft.media, brand));
    onOpen(draft.reelId);
  };

  const confirmDelete = (reel: ReelSummary) =>
    Alert.alert('릴스를 지울까요?', `${reel.name}의 편집 내용이 사라져요. 갤러리의 영상은 그대로 있어요.`, [
      { text: '취소', style: 'cancel' },
      {
        text: '지우기',
        style: 'destructive',
        onPress: () => {
          deleteReel(reel.id);
          setReels(listReels());
        },
      },
    ]);

  return (
    <SafeAreaView style={styles.root} edges={['bottom', 'left', 'right']}>
      <Text style={styles.title}>만들기</Text>
      {reels.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>첫 릴스를 만들어 보세요</Text>
          <Text style={styles.emptyBody}>갤러리에 있는 영상을 고르면 자르고, 자막을 넣어 완성할 수 있어요.</Text>
        </View>
      ) : (
        <FlatList
          data={reels}
          keyExtractor={(reel) => reel.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.list}
          ListHeaderComponent={<Text style={styles.section}>이어서 편집</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Pressable
                onPress={() => onOpen(item.id)}
                accessibilityRole="button"
                accessibilityLabel={`${item.name} 이어서 편집`}
              >
                <Image source={{ uri: item.cover }} style={styles.cover} resizeMethod="resize" />
              </Pressable>
              <View style={styles.cardRow}>
                <View style={styles.cardText}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.meta}>
                    {`${formatTime(item.duration)}, ${formatWhen(item.updatedAt, Date.now())}`}
                  </Text>
                </View>
                <Pressable
                  style={hitArea}
                  onPress={() => confirmDelete(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name} 지우기`}
                >
                  <Trash2 size={20} color={colors.sub} />
                </Pressable>
              </View>
            </View>
          )}
        />
      )}
      <View style={styles.footer}>
        <Button label="새 릴스 만들기" onPress={startNew} />
      </View>

      {importing && <ImportOverlay {...importing} />}
      {draft && (
        <SetupSheet
          media={draft.media}
          coverUri={(m) => reelFile(draft.reelId, m.thumbs[0]).uri}
          skipped={draft.skipped}
          onStart={start}
          onClose={closeDraft}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: {
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: fontSize.display,
  },
  section: { marginBottom: space.md, color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.large },
  list: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  row: { gap: space.md },
  card: { width: '48%', marginBottom: space.lg },
  cover: { width: '100%', aspectRatio: 3 / 4, borderRadius: radius.md, backgroundColor: colors.raised },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  cardText: { flex: 1 },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: fontSize.body },
  meta: { marginTop: 2, color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.small },
  empty: { flex: 1, justifyContent: 'center', gap: space.sm, paddingHorizontal: space.lg },
  emptyTitle: { color: colors.text, fontFamily: fonts.bold, fontSize: fontSize.title },
  emptyBody: { color: colors.sub, fontFamily: fonts.regular, fontSize: fontSize.large, lineHeight: 26 },
  footer: { paddingHorizontal: space.lg, paddingVertical: space.md },
});
