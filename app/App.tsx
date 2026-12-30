import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, LogBox, Share, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';

import AskBar from './src/components/AskBar';
import { DialogProvider, useDialog } from './src/components/Dialog';
import ImportOverlay from './src/components/ImportOverlay';
import DealSheet from './src/components/DealSheet';
import NotReady from './src/components/NotReady';
import Splash from './src/components/Splash';
import TabBar from './src/components/TabBar';
import type { Tab } from './src/components/TabIcon';
import { ToastProvider, useToast } from './src/components/Toast';
import TextSheet from './src/components/editor/TextSheet';
import { useAccount, type Account } from './src/data/account';
import { missingPart, OPEN_TALK } from './src/data/channel';
import { listSaved, moveOn, newDeal, pastPay, saveDeals, toDeal, type Found, type SavedDeal } from './src/data/deals';
import { WHY, type Script, type Subject } from './src/data/dialogs';
import { DEALS, type Deal } from './src/data/example';
import { addExampleReels } from './src/data/exampleReels';
import { bestOf } from './src/data/insights';
import { PRIVACY, TERMS } from './src/data/legal';
import type { License } from './src/data/licenses';
import { loadMemory } from './src/data/memory';
import { noticesOf, type NoticeOpen } from './src/data/notices';
import { dayOf, listPlans, type Plan } from './src/data/plans';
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
import { dealChecks, firstSuggestions, isLeft, suggest, type Suggestion } from './src/data/suggestions';
import { useChannel } from './src/data/useChannel';
import { useExample } from './src/data/useExample';
import { useNotices } from './src/data/useNotices';
import { useReplies } from './src/data/useReplies';
import { keepWriting } from './src/data/writings';
import { createProject, freeName, newId, type Media, type Project } from './src/editor/project';
import { deleteReel, listReels, loadReel, reelFile, saveReel, type ReelSummary } from './src/editor/store';
import { importText, useVideoImport } from './src/editor/useVideoImport';
import AssistantScreen, { type Writing } from './src/screens/AssistantScreen';
import CreateScreen, { NewReelScreen } from './src/screens/CreateScreen';
import DealScreen, { DropScreen } from './src/screens/DealScreen';
import DealsScreen, { AddDealScreen } from './src/screens/DealsScreen';
import EditorScreen from './src/screens/EditorScreen';
import HomeScreen from './src/screens/HomeScreen';
import IncomeScreen from './src/screens/IncomeScreen';
import LegalScreen from './src/screens/LegalScreen';
import { LicenseScreen, LicensesScreen } from './src/screens/LicensesScreen';
import LoginScreen from './src/screens/LoginScreen';
import MemoryScreen, { WritingsScreen } from './src/screens/MemoryScreen';
import MyScreen, { PayScreen, StorageScreen } from './src/screens/MyScreen';
import PublishScreen from './src/screens/PublishScreen';
import ShootScreen from './src/screens/ShootScreen';
import SignupScreen from './src/screens/SignupScreen';
import ReelStatsScreen from './src/screens/ReelStatsScreen';
import StatsScreen from './src/screens/StatsScreen';
import TalkScreen from './src/screens/TalkScreen';
import { colors, fonts } from './src/theme';

// 개발 중 화면 아래에 뜨는 경고 배너를 끈다. 누르면 DevTools 창이 열린다
LogBox.ignoreAllLogs();

// 탭 위에 쌓이는 화면. 뒤로 가면 맨 위의 것부터 닫힌다
type Page =
  | { kind: 'chat'; subject: Subject; said?: string; typing?: boolean }
  | { kind: 'deal' | 'drop' | 'shoot' | 'publish' | 'reel'; id: string }
  | { kind: 'income' | 'talk' | 'new' | 'addDeal' }
  | { kind: 'my' | 'memory' | 'writings' | 'pay' | 'storage' | 'terms' | 'privacy' | 'licenses' }
  | { kind: 'license'; license: License };

const readWorks = () => ({ reels: listReels(), shoots: listShoots() });

// onErased는 저장한 것을 모두 지운 뒤에 부른다
type MainProps = { account: Account; onImporting: (text: string | null) => void; onErased: () => void };

function Main({ account, onImporting, onErased }: MainProps) {
  const toast = useToast();
  const dialog = useDialog();
  const [tab, setTab] = useState<Tab>('home');
  const [pages, setPages] = useState<Page[]>(OPEN_TALK ? [{ kind: 'talk' }] : []);
  const [example, setExample] = useExample();
  const { connection, refresh: receive, pull } = useChannel(example);
  const channel = connection.state === 'on' ? connection.channel : null;
  const best = channel && bestOf(channel.posts);
  const replies = useReplies(channel);
  const [saved, setSaved] = useState(listSaved);
  const [plans, setPlans] = useState(listPlans);
  // 달력에서 고른 날짜. 협찬 목록을 볼 때는 null이다
  const [day, setDay] = useState<Date | null>(null);
  // 완성본을 만들었거나 새로 시작해서 더 제안하지 않을 일
  const [finished, setFinished] = useState(() => saved.filter(({ made }) => made).map(({ id }) => id));
  const [writing, setWriting] = useState<Writing | null>(null);
  // 직접 적거나 고치는 협찬
  const [typed, setTyped] = useState<SavedDeal | null>(null);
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

  // 직접 넣은 협찬을 앞에 둔다
  const own = saved.map((one) => toDeal(one));
  const allDeals = example ? [...own, ...DEALS] : own;
  const deals = allDeals.filter(({ dropped }) => dropped === undefined);
  // 예시를 꺼도 예시 협찬으로 만든 릴스는 남으므로 모두에서 찾는다
  const dealOf = (id: string | null) => [...own, ...DEALS].find((deal) => deal.id === id) ?? null;
  const changeSaved = (next: SavedDeal[]) => {
    saveDeals(next);
    setSaved(next);
  };
  const changeDeal = (id: string, change: (deal: SavedDeal) => SavedDeal) =>
    changeSaved(saved.map((one) => (one.id === id ? change(one) : one)));

  const sentOf = (id: string) => saved.find((one) => one.id === id)?.sent ?? (replies.isSent(id) ? replies.textOf(id) : null);
  const isDone = (id: string) => finished.includes(id) || (sentOf(id) !== null && dealOf(id)?.stage === '제안');
  // 누른 알림의 화면을 연다. 편집하던 릴스는 고칠 때마다 저장되어 있다
  const openNotice = (to: NoticeOpen) => {
    setReel(null);
    setTyped(null);
    setWriting(null);
    refresh();
    if (to.kind === 'deal' && saved.some(({ id }) => id === to.id)) go('deals', { kind: 'deal', id: to.id });
    else if (to.kind === 'day') {
      setDay(dayOf(to.date));
      go('deals');
    } else go('home');
  };
  const notices = useNotices(noticesOf(own.filter(({ dropped }) => dropped === undefined), plans, isDone), openNotice, dialog);
  // 방금 저장한 것에 알릴 때가 있으면 알림을 켤지 묻는다
  const offerNotices = (changed: SavedDeal[], added: Plan[]) => {
    if (noticesOf(changed.map((one) => toDeal(one)), added, isDone).length > 0) notices.offer();
  };
  const changePlans = (next: Plan[]) => {
    setPlans(next);
    offerNotices([], next.filter((one) => !plans.includes(one)));
  };
  const reelOf = (dealId: string) => reels.find((item) => item.dealId === dealId);
  const coverOf = (dealId: string) => reelOf(dealId)?.cover;
  // 릴스를 고칠 때만 파일을 다시 읽는다
  const checks = useMemo(
    () =>
      Object.fromEntries(
        [...saved.map((one) => toDeal(one)), ...DEALS].flatMap(({ id, reelGuide }) => {
          const made = reels.find((item) => item.dealId === id);
          return reelGuide ? [[id, dealChecks(reelGuide, made ? loadReel(made.id) : null)]] : [];
        }),
      ),
    [reels, saved],
  );
  const leftOf = (dealId: string) => (reelOf(dealId) ? (checks[dealId] ?? []).filter(isLeft).length : null);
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

  const deleteWork = (id: string) => {
    deleteReel(id);
    refresh();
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
  const plan = () => push({ kind: 'chat', subject: { kind: 'plan' } });
  const addDeal = (found: Found, original: string) => {
    const id = newId('d');
    const deal = { ...found, id, original, sent: null, dropped: null, made: false };
    changeSaved([deal, ...saved]);
    offerNotices([deal], []);
    toast('협찬과 달력에 넣었어요.');
    go('deals', { kind: 'deal', id });
  };
  const isSaved = (deal: SavedDeal) => saved.some(({ id }) => id === deal.id);
  const saveTyped = (deal: SavedDeal) => {
    setTyped(null);
    offerNotices([deal], []);
    if (isSaved(deal)) {
      changeDeal(deal.id, () => deal);
      return;
    }
    changeSaved([deal, ...saved]);
    toast('협찬과 달력에 넣었어요.');
    go('deals', { kind: 'deal', id: deal.id });
  };
  const drop = (id: string, why: string) => {
    const sent = sentOf(id) !== null;
    changeDeal(id, (one) => ({ ...one, dropped: why }));
    go('deals');
    if (sent) {
      toast('안 하기로 한 협찬으로 옮겼어요.');
      return;
    }
    dialog({
      title: '거절하는 답장도 쓸까요?',
      body: '협찬은 안 하기로 한 것으로 옮겨 뒀어요.',
      close: '괜찮아요',
      action: {
        label: '답장 쓰기',
        onPress: () => push({ kind: 'chat', subject: { kind: 'deal', id }, said: '이 제안을 거절하는 답장을 써 줘' }),
      },
    });
  };
  const sendReply = async (dealId: string | null, text: string, wrote: string) => {
    if (dealId && !dealOf(dealId)?.own) {
      replies.edit(dealId, text);
      replies.send(dealId);
      toast('답장을 보냈어요.');
      setPages([]);
      return;
    }
    await Share.share({ message: text });
    if (!dealId) {
      keepWriting({ kind: 'reply', of: newId('w'), to: '답장', ai: wrote, mine: text });
      return;
    }
    // 안드로이드는 실제로 보냈는지 알려 주지 않는다
    dialog({
      title: '답장을 보냈나요?',
      body: dealOf(dealId)?.dropped ? '보냈으면 보낸 답장을 함께 남겨 둘게요.' : '보냈으면 답을 기다리는 협찬으로 옮겨 둘게요.',
      close: '아직이요',
      action: {
        label: '보냈어요',
        onPress: () => {
          changeDeal(dealId, (one) => ({ ...one, sent: text }));
          keepWriting({ kind: 'reply', of: dealId, to: dealOf(dealId)!.brand, ai: wrote, mine: text });
          setPages([]);
        },
      },
    });
  };
  // CAN_CONNECT를 켤 때 로그인을 잇는다. 그 전에는 이것을 부르는 버튼이 없다
  const connect = () => toast('인스타그램 연결은 아직 준비하고 있어요.');
  const make = () => push({ kind: 'new' });
  const addWays = { onPaste: paste, onType: () => setTyped(newDeal(newId('d'))), onConnect: connect };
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
        deal={dealOf(reel.dealId)}
        onExported={() => {
          exported.current = true;
          if (!reel.dealId) return;
          setFinished((ids) => [...ids, reel.dealId!]);
          changeDeal(reel.dealId, (one) => ({ ...one, made: true }));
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
      const deal = dealOf(page.id);
      return (
        deal && (
          <DealScreen
            deal={deal}
            sent={sentOf(deal.id)}
            cover={coverOf(deal.id)}
            checks={checks[deal.id] ?? []}
            finished={finished.includes(deal.id)}
            past={pastPay(deal, allDeals)}
            onReply={() => reply(deal.id)}
            onEdit={() => editDeal(deal.id)}
            onNext={deal.own ? () => changeDeal(deal.id, moveOn) : undefined}
            onDrop={deal.own ? () => push({ kind: 'drop', id: deal.id }) : undefined}
            onUndrop={deal.own ? () => changeDeal(deal.id, (one) => ({ ...one, dropped: null })) : undefined}
            onChange={deal.own ? () => setTyped(saved.find(({ id }) => id === deal.id)!) : undefined}
            onBack={back}
          />
        )
      );
    }
    if (page?.kind === 'drop') return <DropScreen sent={sentOf(page.id) !== null} onPick={(why) => drop(page.id, why)} onBack={back} />;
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
      const post = channel?.posts.find(({ id }) => id === page.id);
      return (
        channel &&
        post && (
          <ReelStatsScreen
            post={post}
            posts={channel.posts}
            status={channel.status.insights}
            cover={channel.covers[post.id]}
            onPlan={() => push({ kind: 'chat', subject: { kind: 'plan', reelId: page.id } })}
            onAsk={() => push({ kind: 'chat', subject: { kind: 'plan', reelId: page.id }, said: WHY })}
            onBack={back}
          />
        )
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
            onSave={(next) => {
              saveReel(next);
              refresh();
            }}
            onWrite={setWriting}
            onBack={back}
          />
        )
      );
    }
    if (page?.kind === 'my') {
      return (
        <MyScreen
          connection={connection}
          onRetry={receive}
          example={example}
          onExample={setExample}
          notices={notices}
          onConnect={connect}
          onOpen={(kind) => push({ kind })}
          onLogOut={account.logOut}
          onQuit={account.quit}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'memory') {
      return <MemoryScreen onWrite={setWriting} onOpenWritings={() => push({ kind: 'writings' })} onBack={back} />;
    }
    if (page?.kind === 'writings') return <WritingsScreen onBack={back} />;
    if (page?.kind === 'pay') return <PayScreen onBack={back} />;
    if (page?.kind === 'storage') {
      return (
        <StorageScreen
          works={[...reels, ...shoots.map((shoot) => ({ id: shoot.id, name: shoot.name, cover: shootCover(shoot) }))]}
          onDelete={deleteWork}
          onErased={onErased}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'terms') return <LegalScreen legal={TERMS} onBack={back} />;
    if (page?.kind === 'privacy') return <LegalScreen legal={PRIVACY} onBack={back} />;
    if (page?.kind === 'licenses') return <LicensesScreen onOpen={(license) => push({ kind: 'license', license })} onBack={back} />;
    if (page?.kind === 'license') return <LicenseScreen license={page.license} onBack={back} />;
    return null;
  };

  const body = () => {
    if (page?.kind === 'chat') {
      return (
        <AssistantScreen
          key={pages.length}
          {...page}
          desk={{ deals: allDeals, isDone, posts: channel?.posts ?? [], plans: listPlans(), shoots, reels }}
          covers={channel?.covers ?? {}}
          onWrite={setWriting}
          onSendReply={sendReply}
          onShoot={startShoot}
          onAddDeal={addDeal}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'income') {
      return (
        <IncomeScreen
          deals={deals}
          pay={loadMemory().pay}
          onPay={() => push({ kind: 'pay' })}
          onOpenDeal={(id) => push({ kind: 'deal', id })}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'addDeal') return <AddDealScreen {...addWays} connected={connection.state !== 'off'} onBack={back} />;
    if (page?.kind === 'new') return <NewReelScreen onPick={() => newReel()} onPlan={plan} onBack={back} />;
    if (page?.kind === 'talk') {
      const lacking = connection.state === 'on' ? missingPart(connection.channel, 'comments') : connection;
      if (lacking || !channel) {
        return lacking && <NotReady connection={lacking} onRetry={receive} onConnect={connect} onMake={make} onBack={back} />;
      }
      return (
        <TalkScreen
          messages={channel.messages}
          replies={replies}
          status={channel.status.comments}
          pull={pull}
          onConnect={connect}
          onRetry={receive}
          onWrite={(message) =>
            setWriting({
              title: '답장',
              placeholder: '보낼 답장을 입력해요',
              text: replies.textOf(message.id),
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
          suggestions={
            channel
              ? suggest({ deals, isDone, leftOf, shoots, best, talkLeft: replies.left })
              : firstSuggestions({ deals, isDone, leftOf, shoots }).filter(({ id }) => id !== 'connect' || connection.state === 'off')
          }
          example={example}
          connected={channel !== null}
          coverOf={({ open: to }) => {
            if (to.kind === 'edit') return coverOf(to.dealId);
            if (to.kind === 'plan') return best ? channel?.covers[best.post.id] : undefined;
            const shoot = to.kind === 'shoot' && shoots.find(({ id }) => id === to.id);
            return shoot ? shootCover(shoot) : undefined;
          }}
          onOpen={open}
          onExample={setExample}
          onNewReel={() => newReel()}
          onTopics={plan}
          onMy={() => push({ kind: 'my' })}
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
          waiting={deals.filter(({ id, stage }) => stage === '제작' && !reelOf(id))}
          subOf={subOf}
          shootCover={shootCover}
          onNew={() => push({ kind: 'new' })}
          onPick={() => newReel()}
          onPlan={plan}
          onOpen={(id) => openEditor(loadReel(id))}
          onOpenShoot={(id) => push({ kind: 'shoot', id })}
          onEditDeal={editDeal}
          onDelete={deleteWork}
        />
      );
    }
    if (tab === 'deals') {
      return (
        <DealsScreen
          deals={deals}
          dropped={allDeals.filter(({ dropped }) => dropped !== undefined)}
          isDone={isDone}
          coverOf={coverOf}
          leftOf={leftOf}
          day={day}
          onDay={setDay}
          onPlans={changePlans}
          onOpenDeal={(id) => push({ kind: 'deal', id })}
          onOpenIncome={() => push({ kind: 'income' })}
          connected={connection.state !== 'off'}
          onAdd={() => push({ kind: 'addDeal' })}
          add={addWays}
        />
      );
    }
    if (connection.state === 'loading' || connection.state === 'failed') {
      return <NotReady name="분석" connection={connection} onRetry={receive} onConnect={connect} onMake={make} />;
    }
    return (
      <StatsScreen
        channel={channel}
        onPlan={(reelId) => push({ kind: 'chat', subject: { kind: 'plan', reelId } })}
        onOpen={(id) => push({ kind: 'reel', id })}
        onMake={make}
        onConnect={connect}
        onRetry={receive}
        pull={pull}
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
      {typed && (
        <DealSheet
          deal={typed}
          onSave={saveTyped}
          onDelete={
            isSaved(typed)
              ? () => {
                  changeSaved(saved.filter(({ id }) => id !== typed.id));
                  setTyped(null);
                  back();
                }
              : undefined
          }
          onClose={() => setTyped(null)}
        />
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
  const account = useAccount();
  const { step } = account;
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: require('./assets/fonts/Pretendard-Regular.otf'),
    [fonts.semibold]: require('./assets/fonts/Pretendard-SemiBold.otf'),
    [fonts.bold]: require('./assets/fonts/Pretendard-Bold.otf'),
    [fonts.heading]: require('./assets/fonts/WantedSans-Bold.otf'),
    [fonts.hand]: require('@expo-google-fonts/nanum-pen-script/400Regular/NanumPenScript_400Regular.ttf'),
  });
  const [importing, setImporting] = useState<string | null>(null);
  // 스플래시가 끝나 갈 때 다음 화면을 그리고, 다 나오면 스플래시를 치운다
  const [entered, setEntered] = useState(false);
  const [splash, setSplash] = useState(true);
  // 가입한 휴대폰인지는 처음 그릴 때 이미 안다
  const [member] = useState(step === 'home');
  // 저장한 것을 모두 지우면 처음 켠 상태로 다시 그린다
  const [round, setRound] = useState(0);

  if (!fontsLoaded && !fontError) {
    return <View style={styles.root} />;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.root} edges={['top']}>
        <ToastProvider>
          <DialogProvider>
            {entered && step === 'login' && <LoginScreen onLogIn={account.logIn} />}
            {entered && step === 'signup' && <SignupScreen onJoin={account.join} onCancel={account.quit} />}
            {entered && step === 'home' && (
              <Main key={round} account={account} onImporting={setImporting} onErased={() => setRound((n) => n + 1)} />
            )}
          </DialogProvider>
        </ToastProvider>
        {importing && <ImportOverlay text={importing} />}
        {splash && <Splash stay={!member} entered={entered} onEnter={() => setEntered(true)} onDone={() => setSplash(false)} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  fill: { flex: 1 },
});
