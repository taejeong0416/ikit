import { useEffect, useState } from 'react';
import { Alert, BackHandler, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

import ImportOverlay from './src/components/ImportOverlay';
import TabBar, { type Tab } from './src/components/TabBar';
import { ToastProvider } from './src/components/Toast';
import { dealOf, type Deal, type Kind, type Stage } from './src/data/example';
import { importVideos, pickVideos } from './src/editor/importMedia';
import { createProject, newId, type Project } from './src/editor/project';
import { deleteReel, listReels, loadReel, saveReel } from './src/editor/store';
import CreateScreen from './src/screens/CreateScreen';
import DealScreen from './src/screens/DealScreen';
import DealsScreen from './src/screens/DealsScreen';
import EditorScreen from './src/screens/EditorScreen';
import StatsScreen from './src/screens/StatsScreen';
import TalkScreen from './src/screens/TalkScreen';
import TodayScreen from './src/screens/TodayScreen';
import { colors, fonts } from './src/theme';

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: require('./assets/fonts/Pretendard-Regular.otf'),
    [fonts.semibold]: require('./assets/fonts/Pretendard-SemiBold.otf'),
    [fonts.bold]: require('./assets/fonts/Pretendard-Bold.otf'),
    [fonts.heading]: require('./assets/fonts/WantedSans-Bold.otf'),
  });
  const [tab, setTab] = useState<Tab>('today');
  const [stage, setStage] = useState<Stage>('제안');
  const [talkKind, setTalkKind] = useState<Kind>('질문');
  const [dealId, setDealId] = useState<string | null>(null);
  const [reel, setReel] = useState<Project | null>(null);
  const [reels, setReels] = useState(listReels);
  const [importing, setImporting] = useState<{ current: number; total: number } | null>(null);

  const deal = dealOf(dealId);
  const refresh = () => setReels(listReels());

  useEffect(() => {
    // 편집 화면은 자기 뒤로 가기를 따로 처리한다
    if (reel) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (importing) return true;
      if (dealId) setDealId(null);
      else if (tab !== 'today') setTab('today');
      else return false;
      return true;
    });
    return () => subscription.remove();
  });

  const newReel = async (from: Deal | null) => {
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
    if (media.length < assets.length) {
      Alert.alert(`영상 ${assets.length - media.length}개는 열 수 없어서 뺐어요`);
    }
    const project = createProject(reelId, media, from);
    saveReel(project);
    setReel(project);
  };

  const reelOf = (id: string) => reels.find((item) => item.dealId === id);
  const editDeal = (id: string) => {
    const made = reelOf(id);
    if (made) setReel(loadReel(made.id));
    else newReel(dealOf(id));
  };

  const screen = () => {
    if (reel) {
      return (
        <EditorScreen
          key={reel.id}
          initial={reel}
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
            hasReel={(id) => reelOf(id) !== undefined}
            onOpenDeal={setDealId}
            onEditDeal={editDeal}
            onOpenPraise={() => {
              setTalkKind('칭찬');
              setTab('talk');
            }}
          />
        )}
        {tab === 'deals' && <DealsScreen stage={stage} onStage={setStage} onOpenDeal={setDealId} />}
        {tab === 'create' && (
          <CreateScreen
            reels={reels}
            onNew={() => newReel(null)}
            onOpen={(id) => setReel(loadReel(id))}
            onEditDeal={editDeal}
            onDeleted={refresh}
          />
        )}
        {tab === 'talk' && <TalkScreen initialKind={talkKind} />}
        {tab === 'stats' && <StatsScreen />}
        <TabBar
          tab={tab}
          onChange={(next) => {
            setTalkKind('질문');
            setTab(next);
          }}
        />
      </>
    );
  };

  if (!fontsLoaded && !fontError) {
    return <View style={styles.root} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToastProvider>{screen()}</ToastProvider>
        {importing && <ImportOverlay {...importing} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
