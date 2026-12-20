import { useEffect, useState } from 'react';
import { BackHandler, LogBox, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

import ImportOverlay from './src/components/ImportOverlay';
import TabBar, { type Tab } from './src/components/TabBar';
import { ToastProvider } from './src/components/Toast';
import TextSheet from './src/components/editor/TextSheet';
import { dealOf, type Deal, type Message } from './src/data/example';
import { useReplies } from './src/data/useReplies';
import { createProject, freeName, newId, type Project } from './src/editor/project';
import { deleteReel, listReels, loadReel, saveReel } from './src/editor/store';
import { importText, useVideoImport } from './src/editor/useVideoImport';
import CreateScreen from './src/screens/CreateScreen';
import DealScreen from './src/screens/DealScreen';
import DealsScreen from './src/screens/DealsScreen';
import EditorScreen from './src/screens/EditorScreen';
import StatsScreen from './src/screens/StatsScreen';
import TalkScreen from './src/screens/TalkScreen';
import TodayScreen from './src/screens/TodayScreen';
import { colors, fonts } from './src/theme';

// 개발 중 화면 아래에 뜨는 경고 배너를 끈다. 누르면 DevTools 창이 열린다
LogBox.ignoreAllLogs();

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: require('./assets/fonts/Pretendard-Regular.otf'),
    [fonts.semibold]: require('./assets/fonts/Pretendard-SemiBold.otf'),
    [fonts.bold]: require('./assets/fonts/Pretendard-Bold.otf'),
    [fonts.heading]: require('./assets/fonts/WantedSans-Bold.otf'),
    [fonts.hand]: require('@expo-google-fonts/nanum-pen-script/400Regular/NanumPenScript_400Regular.ttf'),
  });
  const [tab, setTab] = useState<Tab>('today');
  const replies = useReplies();
  const [finished, setFinished] = useState<string[]>([]);
  // 답장을 쓰고 있는 댓글
  const [message, setMessage] = useState<Message | null>(null);
  const [writingDeal, setWritingDeal] = useState(false);
  const [dealId, setDealId] = useState<string | null>(null);
  const [reel, setReel] = useState<Project | null>(null);
  const [reels, setReels] = useState(listReels);
  const { progress: importing, pick } = useVideoImport();

  const deal = dealOf(dealId);
  const refresh = () => setReels(listReels());

  useEffect(() => {
    // 편집 화면은 자기 뒤로 가기를 따로 처리한다
    if (reel) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (importing) return true;
      if (message) setMessage(null);
      else if (writingDeal) setWritingDeal(false);
      else if (dealId) setDealId(null);
      else if (tab !== 'today') setTab('today');
      else return false;
      return true;
    });
    return () => subscription.remove();
  });

  const newReel = async ({ from = null, name }: { from?: Deal | null; name?: string }) => {
    const reelId = newId('r');
    const media = await pick(reelId);
    if (!media) return;
    if (media.length === 0) {
      deleteReel(reelId);
      return;
    }
    const taken = reels.map((item) => item.name);
    const created = createProject(reelId, media, from, taken);
    const project = name ? { ...created, name: freeName(name, taken) } : created;
    saveReel(project);
    setReel(project);
  };

  const reelOf = (id: string) => reels.find((item) => item.dealId === id);
  const editDeal = (id: string) => {
    const made = reelOf(id);
    if (made) setReel(loadReel(made.id));
    else newReel({ from: dealOf(id) });
  };

  const screen = () => {
    if (reel) {
      return (
        <EditorScreen
          key={reel.id}
          initial={reel}
          onExported={() => {
            if (reel.dealId) setFinished((ids) => [...ids, reel.dealId!]);
          }}
          onBack={() => {
            setReel(null);
            refresh();
          }}
        />
      );
    }
    if (deal) {
      return (
        <DealScreen
          deal={deal}
          replies={replies}
          writing={writingDeal}
          onWriting={setWritingDeal}
          hasReel={reelOf(deal.id) !== undefined}
          onEdit={() => editDeal(deal.id)}
          onBack={() => setDealId(null)}
        />
      );
    }
    return (
      <>
        {tab === 'today' && (
          <TodayScreen
            replies={replies}
            finished={finished}
            coverOf={(id) => reelOf(id)?.cover}
            onOpenDeal={setDealId}
            onEditDeal={editDeal}
            onOpenTalk={() => setTab('talk')}
            onNewReel={() => newReel({})}
          />
        )}
        {tab === 'deals' && <DealsScreen replies={replies} coverOf={(id) => reelOf(id)?.cover} onOpenDeal={setDealId} />}
        {tab === 'create' && (
          <CreateScreen
            reels={reels}
            onNew={(name) => newReel({ name })}
            onOpen={(id) => setReel(loadReel(id))}
            onEditDeal={editDeal}
            onDeleted={refresh}
          />
        )}
        {tab === 'talk' && <TalkScreen replies={replies} onWrite={setMessage} />}
        {tab === 'stats' && <StatsScreen onMake={() => setTab('create')} />}
        <TabBar
          tab={tab}
          onChange={setTab}
        />
        {message && (
          <TextSheet
            title="답장"
            placeholder="보낼 답장을 입력해요"
            multiline
            initialText={replies.textOf(message.id, message.reply)}
            onDone={(text) => {
              if (text.trim() !== '') replies.edit(message.id, text.trim());
              setMessage(null);
            }}
            onClose={() => setMessage(null)}
          />
        )}
      </>
    );
  };

  if (!fontsLoaded && !fontError) {
    return <View style={styles.root} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToastProvider>{screen()}</ToastProvider>
        {importing && <ImportOverlay text={importText(importing)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
