import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, LogBox, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

import AskBar from './src/components/AskBar';
import { DialogProvider } from './src/components/Dialog';
import ImportOverlay from './src/components/ImportOverlay';
import TabBar from './src/components/TabBar';
import type { Tab } from './src/components/TabIcon';
import { ToastProvider, useToast } from './src/components/Toast';
import TextSheet from './src/components/editor/TextSheet';
import { COVERS } from './src/data/covers';
import { SAY, type Script, type Subject } from './src/data/dialogs';
import { BEST, dealOf, DEALS, type Deal } from './src/data/example';
import { addExampleReels } from './src/data/exampleReels';
import {
  addMedia,
  closeShoot,
  createShoot,
  deleteMedia,
  dropMedia,
  listShoots,
  orderReels,
  saveShoot,
  type Shoot,
} from './src/data/shoot';
import { dealChecks, firstSuggestions, suggest, type Suggestion } from './src/data/suggestions';
import { useExample } from './src/data/useExample';
import { useReplies } from './src/data/useReplies';
import { createProject, freeName, newId, type Media, type Project } from './src/editor/project';
import { deleteReel, listReels, loadReel, reelFile, saveReel, type ReelSummary } from './src/editor/store';
import { importText, useVideoImport } from './src/editor/useVideoImport';
import AssistantScreen, { type Writing } from './src/screens/AssistantScreen';
import CreateScreen, { NewReelScreen } from './src/screens/CreateScreen';
import DealScreen from './src/screens/DealScreen';
import DealsScreen from './src/screens/DealsScreen';
import EditorScreen from './src/screens/EditorScreen';
import HomeScreen from './src/screens/HomeScreen';
import IncomeScreen from './src/screens/IncomeScreen';
import PublishScreen from './src/screens/PublishScreen';
import ShootScreen from './src/screens/ShootScreen';
import ReelStatsScreen from './src/screens/ReelStatsScreen';
import StatsScreen from './src/screens/StatsScreen';
import TalkScreen from './src/screens/TalkScreen';
import { colors, fonts } from './src/theme';

// 개발 중 화면 아래에 뜨는 경고 배너를 끈다. 누르면 DevTools 창이 열린다
LogBox.ignoreAllLogs();

// 탭 위에 쌓이는 화면. 뒤로 가면 맨 위의 것부터 닫힌다
type Page =
  | { kind: 'chat'; subject: Subject; said?: string; typing?: boolean }
  | { kind: 'deal' | 'shoot' | 'publish' | 'reel'; id: string }
  | { kind: 'income' | 'talk' | 'new' };

const readWorks = () => ({ reels: listReels(), shoots: listShoots() });

function Main({ onImporting }: { onImporting: (text: string | null) => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('home');
  const [pages, setPages] = useState<Page[]>([]);
  const [example, setExample] = useExample();
  const replies = useReplies();
  // 달력에서 고른 날짜. 협찬 목록을 볼 때는 null이다
  const [day, setDay] = useState<Date | null>(null);
  // 완성본을 만들었거나 새로 시작해서 더 제안하지 않을 일
  const [finished, setFinished] = useState<string[]>([]);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [reel, setReel] = useState<Project | null>(null);
  const exported = useRef(false);
  const [{ reels, shoots }, setWorks] = useState(readWorks);
  const { progress: importing, pick } = useVideoImport();

  const page = pages.at(-1);
  const refresh = () => setWorks(readWorks());
  const push = (next: Page) => setPages((old) => [...old, next]);
  const back = () => setPages((old) => old.slice(0, -1));
  const go = (next: Tab, ...onTop: Page[]) => {
    setTab(next);
    setPages(onTop);
  };

  useEffect(() => {
    if (example) addExampleReels(reels).then((added) => added && refresh());
  }, [example]);

  useEffect(() => {
    onImporting(importing && importText(importing));
  }, [importing, onImporting]);

  useEffect(() => {
    // 편집 화면은 자기 뒤로 가기를 따로 처리한다
    if (reel) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (importing) return true;
      if (writing) setWriting(null);
      else if (page) back();
      else if (tab !== 'home') setTab('home');
      else return false;
      return true;
    });
    return () => subscription.remove();
  });

  const isDone = (id: string) => replies.isSent(id) || finished.includes(id);
  const reelOf = (dealId: string) => reels.find((item) => item.dealId === dealId);
  const coverOf = (dealId: string) => reelOf(dealId)?.cover;
  // 릴스를 고칠 때만 파일을 다시 읽는다
  const checks = useMemo(
    () =>
      Object.fromEntries(
        DEALS.flatMap(({ id, reelGuide }) => {
          const made = reels.find((item) => item.dealId === id);
          return reelGuide ? [[id, dealChecks(reelGuide, made ? loadReel(made.id) : null)]] : [];
        }),
      ),
    [reels],
  );
  const leftOf = (dealId: string) => (reelOf(dealId) ? (checks[dealId] ?? []).filter(({ done }) => !done).length : null);
  const mediaCover = (shoot: Shoot, media: Media) => reelFile(shoot.id, media.thumbs[0]).uri;
  const shootCover = (shoot: Shoot) => (shoot.media.length > 0 ? mediaCover(shoot, shoot.media[0]) : undefined);

  const openEditor = (project: Project | null) => {
    exported.current = false;
    setReel(project);
  };
  const newReel = async (from: Deal | null = null) => {
    const reelId = newId('r');
    const media = await pick(reelId);
    if (!media) return;
    if (media.length === 0) {
      deleteReel(reelId);
      return;
    }
    const project = createProject(reelId, media, from, reels.map(({ name }) => name));
    saveReel(project);
    setPages([]);
    openEditor(project);
  };
  const editDeal = (id: string) => {
    const made = reelOf(id);
    if (made) openEditor(loadReel(made.id));
    else newReel(dealOf(id));
  };

  const startShoot = ({ topic, scenes }: Script) => {
    const shoot = createShoot(newId('r'), freeName(topic, [...reels, ...shoots].map(({ name }) => name)), scenes);
    saveShoot(shoot);
    refresh();
    setFinished((ids) => [...ids, 'plan']);
    go('create', { kind: 'shoot', id: shoot.id });
  };
  const addShots = async (shoot: Shoot) => {
    const media = await pick(shoot.id);
    if (!media || media.length === 0) return;
    saveShoot({ ...addMedia(shoot, media), updatedAt: Date.now() });
    refresh();
  };
  const dropShot = (shoot: Shoot, media: Media) => {
    saveShoot(dropMedia(shoot, media.id));
    deleteMedia(shoot.id, media);
    refresh();
  };
  const editShoot = (shoot: Shoot) => {
    const taken = reels.map(({ name }) => name);
    const project = { ...createProject(shoot.id, shoot.media, null), name: freeName(shoot.name, taken) };
    saveReel(project);
    closeShoot(shoot.id);
    setPages([]);
    openEditor(project);
  };

  const reply = (id: string) => push({ kind: 'chat', subject: { kind: 'deal', id } });
  const paste = () => push({ kind: 'chat', subject: { kind: 'paste' } });
  const plan = () =>
    push({ kind: 'chat', ...(example ? { subject: { kind: 'plan' } } : { subject: { kind: 'free' }, said: SAY.topics }) });
  const connect = () => toast('인스타그램 연결은 아직 준비하고 있어요.');
  const showExample = () => {
    setExample(true);
    setPages([]);
  };
  const open = ({ open: to }: Suggestion) => {
    if (to.kind === 'edit') editDeal(to.dealId);
    else if (to.kind === 'reply') reply(to.dealId);
    else if (to.kind === 'shoot') push({ kind: 'shoot', id: to.id });
    else if (to.kind === 'talk') push({ kind: 'talk' });
    else if (to.kind === 'plan') plan();
    else if (to.kind === 'pick') newReel();
    else if (to.kind === 'paste') paste();
    else connect();
  };

  if (reel) {
    return (
      <EditorScreen
        key={reel.id}
        initial={reel}
        onExported={() => {
          exported.current = true;
          if (reel.dealId) setFinished((ids) => [...ids, reel.dealId!]);
        }}
        onBack={() => {
          setReel(null);
          refresh();
          if (exported.current) push({ kind: 'publish', id: reel.id });
        }}
      />
    );
  }

  const urgent = (dealId: string | null) =>
    dealId && !finished.includes(dealId) ? dealOf(dealId)?.postIn : undefined;
  const subOf = ({ dealId }: ReelSummary) => {
    if (!dealId) return null;
    if (finished.includes(dealId)) return '완성본을 만들었어요';
    return dealOf(dealId)?.due ?? null;
  };

  // 아래에 입력창과 탭을 두지 않는 화면
  const full = () => {
    if (page?.kind === 'deal') {
      const deal = dealOf(page.id)!;
      return (
        <DealScreen
          deal={deal}
          sent={replies.isSent(deal.id) ? replies.textOf(deal.id, deal.draft) : null}
          cover={coverOf(deal.id)}
          checks={checks[deal.id] ?? []}
          finished={finished.includes(deal.id)}
          onReply={() => reply(deal.id)}
          onEdit={() => editDeal(deal.id)}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'shoot') {
      const shoot = shoots.find(({ id }) => id === page.id);
      return (
        shoot && (
          <ShootScreen
            shoot={shoot}
            coverOf={(media) => mediaCover(shoot, media)}
            onPick={() => addShots(shoot)}
            onDrop={(media) => dropShot(shoot, media)}
            onEdit={() => editShoot(shoot)}
            onBack={back}
          />
        )
      );
    }
    if (page?.kind === 'reel') {
      return (
        <ReelStatsScreen
          id={page.id}
          onPlan={() => push({ kind: 'chat', subject: { kind: 'plan', reelId: page.id } })}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'publish') {
      const project = loadReel(page.id);
      return (
        project && (
          <PublishScreen
            project={project}
            cover={reels.find(({ id }) => id === page.id)?.cover}
            deal={dealOf(project.dealId)}
            onWrite={setWriting}
            onBack={back}
          />
        )
      );
    }
    return null;
  };

  const body = () => {
    if (page?.kind === 'chat') {
      return (
        <AssistantScreen
          key={pages.length}
          {...page}
          example={example}
          onWrite={setWriting}
          onSendReply={(dealId, text) => {
            replies.edit(dealId, text);
            replies.send(dealId);
            toast('답장을 보냈어요.');
            setPages([]);
          }}
          onShoot={startShoot}
          onExample={showExample}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'income') return <IncomeScreen onOpenDeal={(id) => push({ kind: 'deal', id })} onBack={back} />;
    if (page?.kind === 'new') return <NewReelScreen onPick={() => newReel()} onPlan={plan} onBack={back} />;
    if (page?.kind === 'talk') {
      return (
        <TalkScreen
          replies={replies}
          onWrite={(message) =>
            setWriting({
              title: '답장',
              placeholder: '보낼 답장을 입력해요',
              text: replies.textOf(message.id, message.reply),
              onDone: (text) => replies.edit(message.id, text),
            })
          }
          onBack={back}
        />
      );
    }
    if (tab === 'home') {
      return (
        <HomeScreen
          suggestions={example ? suggest({ isDone, leftOf, shoots }) : firstSuggestions(shoots)}
          example={example}
          coverOf={({ open: to }) => {
            if (to.kind === 'edit') return coverOf(to.dealId);
            if (to.kind === 'plan') return COVERS[BEST.id];
            const shoot = to.kind === 'shoot' && shoots.find(({ id }) => id === to.id);
            return shoot ? shootCover(shoot) : undefined;
          }}
          onOpen={open}
          onExample={setExample}
          onNewReel={() => newReel()}
          onTopics={plan}
        />
      );
    }
    if (tab === 'create') {
      const ordered = orderReels(reels, urgent);
      return (
        <CreateScreen
          reels={ordered}
          urgent={ordered.length > 0 && urgent(ordered[0].dealId) !== undefined}
          shoots={shoots}
          waiting={example ? DEALS.filter(({ id, stage }) => stage === '제작' && !reelOf(id)) : []}
          subOf={subOf}
          shootCover={shootCover}
          onNew={() => push({ kind: 'new' })}
          onPick={() => newReel()}
          onPlan={plan}
          onOpen={(id) => openEditor(loadReel(id))}
          onOpenShoot={(id) => push({ kind: 'shoot', id })}
          onEditDeal={editDeal}
          onDelete={(id) => {
            deleteReel(id);
            refresh();
          }}
        />
      );
    }
    if (tab === 'deals') {
      return (
        <DealsScreen
          example={example}
          isDone={isDone}
          coverOf={coverOf}
          leftOf={leftOf}
          day={day}
          onDay={setDay}
          onOpenDeal={(id) => push({ kind: 'deal', id })}
          onEditDeal={editDeal}
          onOpenIncome={() => push({ kind: 'income' })}
          onPaste={paste}
        />
      );
    }
    return (
      <StatsScreen
        example={example}
        onPlan={plan}
        onOpen={(id) => push({ kind: 'reel', id })}
        onConnect={connect}
        onExample={showExample}
      />
    );
  };

  return (
    <>
      {full() ?? (
        <>
          <View style={styles.fill}>{body()}</View>
          {page?.kind !== 'chat' && (
            <AskBar onPress={() => push({ kind: 'chat', subject: { kind: 'free' }, typing: true })} />
          )}
          <TabBar tab={tab} onChange={(next) => go(next)} />
        </>
      )}
      {writing && (
        <TextSheet
          title={writing.title}
          placeholder={writing.placeholder}
          multiline
          initialText={writing.text}
          onDone={(text) => {
            if (text.trim() !== '') writing.onDone(text.trim());
            setWriting(null);
          }}
          onClose={() => setWriting(null)}
        />
      )}
    </>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: require('./assets/fonts/Pretendard-Regular.otf'),
    [fonts.semibold]: require('./assets/fonts/Pretendard-SemiBold.otf'),
    [fonts.bold]: require('./assets/fonts/Pretendard-Bold.otf'),
    [fonts.heading]: require('./assets/fonts/WantedSans-Bold.otf'),
    [fonts.hand]: require('@expo-google-fonts/nanum-pen-script/400Regular/NanumPenScript_400Regular.ttf'),
  });
  const [importing, setImporting] = useState<string | null>(null);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.root} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToastProvider>
          <DialogProvider>
            <Main onImporting={setImporting} />
          </DialogProvider>
        </ToastProvider>
        {importing && <ImportOverlay text={importing} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
});
