import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, LogBox, Share, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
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
import { Arrived } from './src/components/Rise';
import { ToastProvider, useToast } from './src/components/Toast';
import TextSheet from './src/components/editor/TextSheet';
import { useAccount, type Account } from './src/data/account';
import { missingPart, OPEN_TALK } from './src/data/channel';
import { FRESH, listSaved, markPosted, mergeDeal, moveOn, newDeal, pastPay, saveDeals, toDeal, type Act, type Again, type Found, type SavedDeal } from './src/data/deals';
import { askPay, DECLINE, dealIdOf, WHY, WRITE_SCRIPT, type Letter, type Script, type Subject } from './src/data/dialogs';
import { DEALS, type Deal, type Stage } from './src/data/example';
import { addExampleReels, isExampleReel } from './src/data/exampleReels';
import { bestOf } from './src/data/insights';
import { createKeeper } from './src/data/keeper';
import { PRIVACY, TERMS } from './src/data/legal';
import type { License } from './src/data/licenses';
import { noticesOf, openKeys, type NoticeOpen } from './src/data/notices';
import { dayOf, listPlans, savePlans, type Plan } from './src/data/plans';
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
import { loadPay } from './src/data/storage';
import { dealChecks, firstSuggestions, isLeft, skippedIn, suggest, type Suggestion } from './src/data/suggestions';
import { useChannel } from './src/data/useChannel';
import { useExample } from './src/data/useExample';
import { useNotices } from './src/data/useNotices';
import { useReplies } from './src/data/useReplies';
import { followDeals, keepSent, startWiki } from './src/data/useWiki';
import type { DocId } from './src/data/wiki';
import { createProject, freeName, newId, type Media, type Project } from './src/editor/project';
import { deleteReel, listReels, loadReel, reelFile, saveReel, type ReelSummary } from './src/editor/store';
import { importText, useVideoImport } from './src/editor/useVideoImport';
import AssistantScreen, { type Writing } from './src/screens/AssistantScreen';
import CreateScreen, { NewReelScreen } from './src/screens/CreateScreen';
import DealScreen, { DropScreen, PaydayScreen } from './src/screens/DealScreen';
import DealsScreen, { AddDealScreen } from './src/screens/DealsScreen';
import EditorScreen from './src/screens/EditorScreen';
import HomeScreen from './src/screens/HomeScreen';
import IncomeScreen from './src/screens/IncomeScreen';
import LegalScreen from './src/screens/LegalScreen';
import { LicenseScreen, LicensesScreen } from './src/screens/LicensesScreen';
import LoginScreen from './src/screens/LoginScreen';
import MemoryScreen, { DocScreen } from './src/screens/MemoryScreen';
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
  // undo는 올리거나 입금되기 전으로 되돌릴 칸이고, 입금일만 고칠 때는 없다
  | { kind: 'payday'; id: string; undo?: Partial<SavedDeal> }
  | { kind: 'deal' | 'drop' | 'shoot' | 'publish' | 'reel'; id: string }
  | { kind: 'income' | 'talk' | 'new' | 'addDeal' }
  | { kind: 'my' | 'memory' | 'pay' | 'storage' | 'terms' | 'privacy' | 'licenses' }
  | { kind: 'license'; license: License };

const MOVED: Partial<Record<Stage, string>> = {
  방문: '방문할 협찬으로 옮겼어요.',
  제작: '만드는 협찬으로 옮겼어요.',
  정산: '끝난 협찬으로 옮겼어요.',
};

const readWorks = () => ({ reels: listReels(), shoots: listShoots() });

// onErased는 저장한 것을 모두 지운 뒤에 부른다
type MainProps = { account: Account; onImporting: (text: string | null) => void; onErased: () => void };

function Main({ account, onImporting, onErased }: MainProps) {
  const toast = useToast();
  const dialog = useDialog();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [pages, putPages] = useState<Page[]>(OPEN_TALK ? [{ kind: 'talk' }] : []);
  // 새 화면을 연 것인지. 뒤로 가거나 탭을 옮기면 화면이 움직이지 않는다
  const [arrived, setArrived] = useState(true);
  const [example, setExample] = useExample();
  const { connection, refresh: receive, pull } = useChannel(example);
  const channel = connection.state === 'on' ? connection.channel : null;
  const best = channel && bestOf(channel.posts);
  const replies = useReplies(channel);
  const [saved, setSaved] = useState(listSaved);
  // 공유 창이나 되돌리기처럼 늦게 불리는 것도 최신 협찬을 고치게 한다
  const latest = useRef(saved);
  const [plans, setPlans] = useState(listPlans);
  // 달력에서 고른 날짜. 협찬 목록을 볼 때는 null이다
  const [day, setDay] = useState<Date | null>(null);
  // 완성본을 만들었거나 새로 시작해서 더 제안하지 않을 일
  const [finished, setFinished] = useState(() => saved.filter(({ made }) => made).map(({ id }) => id));
  const [writing, setWriting] = useState<Writing | null>(null);
  // 대화나 비서의 기억 위에 여는 문서
  const [doc, setDoc] = useState<DocId | null>(null);
  // 직접 적거나 고치는 협찬
  const [typed, setTyped] = useState<SavedDeal | null>(null);
  const [reel, setReel] = useState<Project | null>(null);
  const exported = useRef(false);
  // 달력에서 일정을 적고 있는지
  const planning = useRef(false);
  // 알림으로 옮겨 가면 협찬 탭을 새로 그려 적던 창을 닫는다
  const [visit, setVisit] = useState(0);
  const [{ reels, shoots }, setWorks] = useState(readWorks);
  const { progress: importing, pick } = useVideoImport();

  const page = pages.at(-1);
  const refresh = () => setWorks(readWorks());
  const setPages = (change: Page[] | ((old: Page[]) => Page[]), opened = false) => {
    putPages(change);
    setArrived(opened);
  };
  const push = (next: Page) => setPages((old) => [...old, next], true);
  const back = () => setPages((old) => old.slice(0, -1));
  const go = (next: Tab, ...onTop: Page[]) => {
    setTab(next);
    setPages(onTop, onTop.length > 0);
  };

  // 저장하지 못한 것. 화면에는 남기고 자리가 나면 다시 저장한다
  const [keeper] = useState(createKeeper);
  const keep = (key: string, save: () => void) =>
    keeper.keep(key, save, () =>
      dialog({
        title: '저장하지 못했어요',
        body: '휴대폰의 저장 공간이 모자란 것 같아요. 릴스를 지우면 못한 저장을 다시 해요. 그 전에 앱을 끄면 방금 고친 것이 사라져요.',
        close: '나중에',
        action: { label: '공간 비우기', onPress: openStorage },
      }),
    );
  const openStorage = () => {
    setReel(null);
    setTyped(null);
    setWriting(null);
    setDoc(null);
    refresh();
    push({ kind: 'storage' });
  };
  useEffect(() => {
    if (!keeper.retry()) return;
    refresh();
    toast('저장하지 못했던 것을 저장했어요.');
  }, [pages, reels, shoots]);

  useEffect(() => {
    if (example) addExampleReels(reels).then((added) => added && refresh());
  }, [example]);

  useEffect(startWiki, []);

  useEffect(() => {
    onImporting(importing && importText(importing));
  }, [importing, onImporting]);

  useEffect(() => {
    // 편집 화면은 자기 뒤로 가기를 따로 처리한다
    if (reel) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (importing) return true;
      if (writing) setWriting(null);
      else if (doc) setDoc(null);
      else if (page) back();
      else if (tab !== 'home') go('home');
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
  const changeSaved = (change: (old: SavedDeal[]) => SavedDeal[]) => {
    const before = latest.current;
    latest.current = change(before);
    const after = latest.current;
    keep('deals', () => saveDeals(latest.current));
    keep('memory', () => followDeals(before, after));
    setSaved(latest.current);
  };
  const changeDeal = (id: string, change: (deal: SavedDeal) => SavedDeal) =>
    changeSaved((old) => old.map((one) => (one.id === id ? change(one) : one)));

  const sentOf = (id: string) => saved.find((one) => one.id === id)?.sent ?? (replies.isSent(id) ? replies.textOf(id) : null);
  const isReplied = (id: string) => saved.find((one) => one.id === id)?.answered ?? replies.isSent(id);
  const isMade = (id: string) => finished.includes(id);
  // 더 제안하지 않을 일
  const isDone = (id: string) => (id === 'plan' ? finished.includes(id) : isReplied(id));
  // 누른 알림의 화면을 연다
  const goNotice = (to: NoticeOpen) => {
    setVisit((n) => n + 1);
    setReel(null);
    setTyped(null);
    setWriting(null);
    setDoc(null);
    refresh();
    if (to.kind === 'deal' && saved.some(({ id }) => id === to.id)) go('deals', { kind: 'deal', id: to.id });
    else if (to.kind === 'day') {
      setDay(dayOf(to.date));
      go('deals');
    } else go('home');
  };
  // 적거나 대화하던 것이 있으면 먼저 묻는다. 편집하던 릴스는 고칠 때마다 저장되어 있다
  const openNotice = (to: NoticeOpen) => {
    const busy = reel || typed || writing || planning.current || page?.kind === 'chat';
    if (!busy) return goNotice(to);
    Keyboard.dismiss();
    dialog({
      title: reel ? '편집을 닫을까요?' : '적던 것을 닫을까요?',
      body: reel ? '고친 내용은 저장되어 있어요. 내보내는 중이면 멈춰요.' : '알림을 열면 이 화면에서 적던 내용이 사라져요.',
      close: '계속하기',
      action: { label: '닫고 열기', onPress: () => goNotice(to) },
    });
  };
  // 예시 협찬에 묶은 일정도 알리도록 예시까지 넘긴다. 예시 협찬 자체는 알리지 않는다
  const noticeDeals = [...own, ...DEALS];
  const notices = useNotices(noticesOf(noticeDeals, plans, isReplied), openKeys(noticeDeals, plans, isReplied), openNotice, dialog);
  // 방금 저장한 것에 알릴 때가 있으면 알림을 켤지 묻는다
  const offerNotices = (changed: SavedDeal[], added: Plan[]) => {
    // 저장하지 못했다고 알리는 창을 덮지 않는다
    if (keeper.hasUnsaved()) return;
    const isWaiting = (id: string) => changed.find((one) => one.id === id)?.answered ?? isReplied(id);
    const about = [...changed.map((one) => toDeal(one)), ...(added.length > 0 ? noticeDeals : [])];
    const keys = [...changed, ...added].map(({ id }) => id);
    if (noticesOf(about, added, isWaiting).some((one) => one.keys.some((key) => keys.some((id) => key.startsWith(`${id} `))))) notices.offer();
  };
  const changePlans = (next: Plan[]) => {
    keep('plans', () => savePlans(next));
    setPlans(next);
    offerNotices([], next.filter((one) => !plans.includes(one)));
  };
  const reelOf = (dealId: string) => reels.find((item) => item.dealId === dealId);
  const coverOf = (dealId: string) => reelOf(dealId)?.cover;
  const shootOf = (dealId: string) => shoots.find((item) => item.dealId === dealId);
  // 예시로 만든 릴스는 세지 않는다
  const started = useMemo(
    () => saved.length > 0 || shoots.length > 0 || reels.some(({ id, dealId }) => !isExampleReel(id) && !DEALS.some((deal) => deal.id === dealId)),
    [saved, shoots, reels],
  );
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
  const skippedOf = (dealId: string) => skippedIn(checks[dealId] ?? []);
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
    keep(project.id, () => saveReel(project));
    setPages([]);
    openEditor(project);
  };
  const editDeal = (id: string) => {
    const made = reelOf(id);
    const shoot = shootOf(id);
    if (made) openEditor(loadReel(made.id));
    else if (shoot) push({ kind: 'shoot', id: shoot.id });
    else newReel(dealOf(id));
  };

  const deleteWork = (id: string) => {
    deleteReel(id);
    keeper.drop(id);
    refresh();
  };
  const startShoot = ({ topic, scenes }: Script, dealId: string | null) => {
    const shoot = createShoot(newId('r'), freeName(topic, [...reels, ...shoots].map(({ name }) => name)), scenes, Date.now(), dealId);
    keep(shoot.id, () => saveShoot(shoot));
    refresh();
    if (dealId === null) setFinished((ids) => [...ids, 'plan']);
    go('create', { kind: 'shoot', id: shoot.id });
  };
  const addShots = async (shoot: Shoot) => {
    const media = await pick(shoot.id);
    if (!media || media.length === 0) return;
    const next = { ...addMedia(shoot, media), updatedAt: Date.now() };
    keep(shoot.id, () => saveShoot(next));
    refresh();
  };
  const dropShot = (shoot: Shoot, media: Media) => {
    const next = dropMedia(shoot, media.id);
    const drop = () => {
      saveShoot(next);
      deleteMedia(shoot.id, media);
    };
    keep(shoot.id, drop);
    refresh();
  };
  const editShoot = (shoot: Shoot) => {
    const taken = reels.map(({ name }) => name);
    const project = { ...createProject(shoot.id, shoot.media, dealOf(shoot.dealId)), name: freeName(shoot.name, taken) };
    // 릴스를 저장한 뒤에만 대본을 지운다
    const start = () => {
      saveReel(project);
      closeShoot(shoot.id);
    };
    if (!keep(shoot.id, start)) return;
    setPages([]);
    openEditor(project);
  };

  const reply = (id: string) => push({ kind: 'chat', subject: { kind: 'deal', id } });
  const paste = () => push({ kind: 'chat', subject: { kind: 'paste' } });
  const plan = () => push({ kind: 'chat', subject: { kind: 'plan' } });
  const publish = (id: string) => {
    const made = reelOf(id);
    push(made ? { kind: 'publish', id: made.id } : { kind: 'deal', id });
  };
  // 협찬을 고치고, 잘못 눌렀으면 되돌릴 수 있게 한다
  const changeWithUndo = (id: string, how: (deal: SavedDeal) => SavedDeal, message?: string) => {
    const before = latest.current.find((one) => one.id === id);
    if (!before) return;
    const after = how(before);
    const undo = Object.fromEntries(Object.entries(before).filter(([key, value]) => value !== after[key as keyof SavedDeal]));
    changeDeal(id, () => after);
    // 입금일을 묻는 화면에서 되돌리고, 답한 뒤에 알림을 묻는다
    if (after.stage === '게시' && before.stage !== '게시') {
      push({ kind: 'payday', id, undo });
      return;
    }
    const takeBack = { label: '되돌리기', onPress: () => changeDeal(id, (one) => ({ ...one, ...undo })) };
    if (before.stage === '게시' && after.stage === '정산' && after.payOn !== null) {
      toast('오늘 입금된 것으로 적었어요.', { label: '날짜 고치기', onPress: () => push({ kind: 'payday', id, undo }) }, takeBack);
    } else toast(message ?? MOVED[after.stage]!, takeBack);
    offerNotices([after], []);
  };
  const savePayday = (id: string, date: string | null) => {
    changeDeal(id, (one) => ({ ...one, payOn: date }));
    back();
    toast(date ? '입금일을 적었어요.' : '입금일을 알게 되면 협찬에서 적어 주세요.');
    offerNotices(latest.current.filter((one) => one.id === id), []);
  };
  const act = (deal: Deal, what: Act) => {
    const { id } = deal;
    const chat = (said?: string) => push({ kind: 'chat', subject: { kind: 'deal', id }, said });
    if (what === 'reply') chat(isReplied(id) ? '브랜드에 다시 보낼 답장을 써 줘' : undefined);
    else if (what === 'answered') changeWithUndo(id, (one) => ({ ...one, answered: true }), '답을 기다리는 협찬으로 옮겼어요.');
    else if (what === 'next') changeWithUndo(id, moveOn);
    else if (what === 'again') push({ kind: 'chat', subject: { kind: 'paste', id } });
    else if (what === 'edit' || what === 'shoot') editDeal(id);
    else if (what === 'script') chat(WRITE_SCRIPT);
    else if (what === 'publish') publish(id);
    else if (what === 'draft') changeWithUndo(id, (one) => ({ ...one, draftSent: true }), '초안을 보낸 것으로 적었어요.');
    else if (what === 'askPay') chat(askPay(deal));
    else if (what === 'payday') push({ kind: 'payday', id });
    else push({ kind: 'drop', id });
  };
  const merge = (id: string, again: Again) => {
    go('deals', { kind: 'deal', id });
    changeWithUndo(id, (one) => mergeDeal(one, again), '협찬 조건을 고쳤어요.');
  };
  const addDeal = (found: Found, original: string, against: string[]) => {
    const id = newId('d');
    const deal = { ...found, ...FRESH, id, original, against };
    changeSaved((old) => [deal, ...old]);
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
    changeSaved((old) => [deal, ...old]);
    toast('협찬과 달력에 넣었어요.');
    go('deals', { kind: 'deal', id: deal.id });
  };
  const drop = (id: string, why: string) => {
    // 하기로 한 뒤에 엎어졌으면 거절하는 답장을 권하지 않는다
    const told = isReplied(id) || dealOf(id)?.stage !== '제안';
    changeDeal(id, (one) => ({ ...one, dropped: why }));
    go('deals');
    if (told || keeper.hasUnsaved()) {
      toast('안 하기로 한 협찬으로 옮겼어요.');
      return;
    }
    dialog({
      title: '거절하는 답장도 쓸까요?',
      body: '협찬은 안 하기로 한 것으로 옮겨 뒀어요.',
      close: '괜찮아요',
      action: {
        label: '답장 쓰기',
        onPress: () => push({ kind: 'chat', subject: { kind: 'deal', id }, said: DECLINE }),
      },
    });
  };
  const sendReply = async (dealId: string | null, text: string, letter: Letter | null) => {
    if (dealId && !dealOf(dealId)?.own) {
      replies.edit(dealId, text);
      replies.send(dealId);
      toast('답장을 보냈어요.');
      setPages([]);
      return;
    }
    const { action } = await Share.share({ message: text });
    const keep = () => letter && keepSent({ ...letter, type: 'sent', reelId: null, text });
    const deal = dealOf(dealId);
    // 하기로 한 뒤에 보내는 글은 협찬의 답장으로 남기지 않는다
    if (!dealId || (deal?.stage !== '제안' && deal?.dropped === undefined)) {
      if (action !== Share.dismissedAction) keep();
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
          changeDeal(dealId, (one) => ({ ...one, sent: text, answered: true }));
          keep();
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
    else if (to.kind === 'publish') publish(to.dealId);
    else if (to.kind === 'deal') push({ kind: 'deal', id: to.dealId });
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
        onSave={(project) => keep(project.id, () => saveReel(project))}
        onBack={() => {
          setReel(null);
          setArrived(false);
          refresh();
          if (exported.current) push({ kind: 'publish', id: reel.id });
        }}
      />
    );
  }

  // 하기로 하고 아직 올리지 않은 협찬인지. 이런 협찬의 릴스에만 마감이 있다
  const isMaking = (deal: Deal | null) => deal !== null && deal.dropped === undefined && (deal.stage === '방문' || deal.stage === '제작');
  const urgent = (dealId: string | null) => (isMaking(dealOf(dealId)) ? dealOf(dealId)?.postIn : undefined);
  const subOf = ({ dealId }: ReelSummary) => {
    if (!dealId) return null;
    const deal = dealOf(dealId);
    if (!deal) return null;
    if (deal.dropped !== undefined) return '안 하기로 한 협찬이에요';
    if (deal.stage === '게시' || deal.stage === '정산') return '올렸어요';
    return isMade(dealId) ? `완성본이 있어요, ${deal.due}` : deal.due;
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
            replied={isReplied(deal.id)}
            cover={coverOf(deal.id)}
            checks={checks[deal.id] ?? []}
            finished={isMade(deal.id)}
            shooting={shootOf(deal.id) !== undefined}
            past={pastPay(deal, allDeals)}
            onAct={(what) => act(deal, what)}
            onUndrop={deal.own ? () => changeDeal(deal.id, (one) => ({ ...one, dropped: null })) : undefined}
            onChange={deal.own ? () => setTyped(saved.find(({ id }) => id === deal.id)!) : undefined}
            onBack={back}
          />
        )
      );
    }
    if (page?.kind === 'drop') {
      return <DropScreen sent={isReplied(page.id)} agreed={dealOf(page.id)?.stage !== '제안'} onPick={(why) => drop(page.id, why)} onBack={back} />;
    }
    if (page?.kind === 'payday') {
      const deal = dealOf(page.id);
      const date = saved.find(({ id }) => id === page.id)?.payOn ?? null;
      const { id, undo } = page;
      const takeBack = () => {
        changeDeal(id, (one) => ({ ...one, ...undo }));
        back();
      };
      return deal && <PaydayScreen deal={deal} date={date} onPick={(next) => savePayday(id, next)} onUndo={undo && takeBack} onBack={back} />;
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
      const deal = dealOf(project?.dealId ?? null);
      return (
        project && (
          <PublishScreen
            project={project}
            cover={reels.find(({ id }) => id === page.id)?.cover}
            deal={deal}
            onSave={(next) => {
              keep(next.id, () => saveReel(next));
              refresh();
            }}
            onWrite={setWriting}
            onPosted={
              deal?.own && isMaking(deal)
                ? () => {
                    go('deals', { kind: 'deal', id: deal.id });
                    changeWithUndo(deal.id, markPosted);
                  }
                : undefined
            }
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
      return <MemoryScreen onOpen={setDoc} onBack={back} />;
    }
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
          desk={{ deals: allDeals, isDone, sentOf, posts: channel?.posts ?? [], plans, shoots, reels }}
          covers={channel?.covers ?? {}}
          onWrite={setWriting}
          onSendReply={sendReply}
          onOpenDoc={setDoc}
          onShoot={(script) => startShoot(script, dealIdOf(page.subject) ?? null)}
          onAddDeal={addDeal}
          savedOf={(id) => saved.find((one) => one.id === id)}
          onMergeDeal={merge}
          onBack={back}
        />
      );
    }
    if (page?.kind === 'income') {
      return (
        <IncomeScreen
          deals={deals}
          pay={loadPay()}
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
              ? suggest({ deals, isDone, isMade, leftOf, skippedOf, shoots, best, talkLeft: replies.left })
              : firstSuggestions({ deals, isDone, isMade, leftOf, skippedOf, shoots }, started).filter(({ id }) => id !== 'connect' || connection.state === 'off')
          }
          example={example}
          connected={channel !== null}
          started={started}
          coverOf={({ open: to }) => {
            if (to.kind === 'edit' || to.kind === 'publish') return coverOf(to.dealId);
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
          waiting={deals.filter(({ id, stage }) => stage === '제작' && !reelOf(id) && !shootOf(id))}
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
          key={visit}
          deals={deals}
          dropped={allDeals.filter(({ dropped }) => dropped !== undefined)}
          isDone={isReplied}
          isMade={isMade}
          coverOf={coverOf}
          leftOf={leftOf}
          skippedOf={skippedOf}
          day={day}
          onDay={setDay}
          plans={plans}
          onPlans={changePlans}
          onPlanning={(on) => {
            planning.current = on;
          }}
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
    <Arrived.Provider value={arrived}>
      {full() ?? (
        <>
          <View style={styles.fill}>{body()}</View>
          {page?.kind !== 'chat' && (
            <AskBar onPress={() => push({ kind: 'chat', subject: { kind: 'free' }, typing: true })} />
          )}
          <TabBar tab={tab} onChange={(next) => go(next)} />
        </>
      )}
      {doc && (
        <View style={[styles.over, { paddingTop: insets.top }]}>
          <DocScreen key={doc} doc={doc} onWrite={setWriting} onBack={() => setDoc(null)} />
        </View>
      )}
      {typed && (
        <DealSheet
          deal={typed}
          onSave={saveTyped}
          onDelete={
            isSaved(typed)
              ? () => {
                  changeSaved((old) => old.filter(({ id }) => id !== typed.id));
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
    </Arrived.Provider>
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
  over: { ...StyleSheet.absoluteFill, backgroundColor: colors.bg },
});
