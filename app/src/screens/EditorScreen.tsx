import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, Linking, Platform, StyleSheet, View } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { Blend, Captions, Music, Scissors, Sticker } from 'lucide-react-native';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FrameDrawer, VideoComposition } from '@azzapp/react-native-skia-video';

import Button from '../components/Button';
import AutoCaptionSheet from '../components/editor/AutoCaptionSheet';
import { CaptionBar, CaptionSheet } from '../components/editor/CaptionList';
import ChatPanel, { type ChatLine } from '../components/editor/ChatPanel';
import ChatWindow, { useChatWindow } from '../components/editor/ChatWindow';
import CutStrip from '../components/editor/CutStrip';
import Dock from '../components/editor/Dock';
import ExportSheet from '../components/editor/ExportSheet';
import MoreSheet from '../components/editor/MoreSheet';
import Preview, { type ReelPlayerController } from '../components/editor/Preview';
import Timeline, { type TimelineHandle } from '../components/editor/Timeline';
import PauseList from '../components/editor/PauseList';
import PlaybackBar from '../components/editor/PlaybackBar';
import Panel, { type Edit, type PanelKey } from '../components/editor/Panel';
import Rail from '../components/editor/Rail';
import RecordPanel from '../components/editor/RecordPanel';
import SoundSheet from '../components/editor/SoundSheet';
import StickerSheet from '../components/editor/StickerSheet';
import TitleSheet, { type TitleSheetKind } from '../components/editor/TitleSheet';
import ToolBar, { toolsOf, type ToolKey } from '../components/editor/ToolBar';
import TextSheet from '../components/editor/TextSheet';
import { ITEM_WIDTH } from '../components/editor/ToolItem';
import TopBar, { ToolTopBar } from '../components/editor/TopBar';
import TrimBar from '../components/editor/TrimBar';
import { useDialog } from '../components/Dialog';
import ImportOverlay from '../components/ImportOverlay';
import { Arrived } from '../components/Rise';
import { useToast } from '../components/Toast';
import type { Deal } from '../data/example';
import { confirmScenes, missingOf, scenesLeft, skipMissing, skipScenes } from '../data/guide';
import { placeLines, type Line } from '../editor/autoCaption';
import { captionCenter, captionFrame } from '../editor/caption';
import { askChat } from '../editor/chatClient';
import { applyEdits, captionIds, chatInput, isUndone, targetOf, type Choices } from '../editor/chatEdit';
import { EDGE } from '../editor/chatWindow';
import { buildReelScene, createReelDrawer } from '../editor/drawReel';
import { hitBox, underReels, type Box, type Point } from '../editor/geometry';
import { applyEdit, createHistory, redo, undo, type History } from '../editor/history';
import type { Effect } from '../editor/effects';
import { freezeFrame, pickPhoto } from '../editor/importMedia';
import { importEffect, importRecording, pickMusic } from '../editor/importSound';
import { closeMode, modeOf, trackEntry, type Entry, type Mode, type Tray } from '../editor/mode';
import {
  addOverlay,
  anchorRange,
  deleteOverlay,
  duplicateOverlay,
  editContent,
  moveAnchor,
  overlayName,
  raiseOverlay,
  spotAt,
  TEXT_DEFAULTS,
  trimAnchor,
  updateOverlay,
  type Content,
  type Place,
} from '../editor/overlays';
import {
  addCaption,
  addFreeze,
  addMedia,
  canCut,
  canSplit,
  captionAt,
  captionBeside,
  captionRanges,
  clampTime,
  clipIndexAt,
  clipRanges,
  compositionKey,
  coverTime,
  cutClip,
  deleteCaption,
  deleteClip,
  duplicateClip,
  editCaption,
  FRAME_SECONDS,
  joinCaption,
  mergeClip,
  moveClip,
  placeClip,
  RATIO_SIZE,
  replaceClip,
  sceneAt,
  sourceTime,
  splitCaption,
  splitClip,
  spotTime,
  timeForSelection,
  totalDuration,
  trimCaption,
  trimClip,
  updateClip,
  type Edge,
  type Project,
  type Range,
  type Selection,
} from '../editor/project';
import { chosenOf, cutPauses, pauseKey, savedOf, type Pause } from '../editor/pauses';
import { PAUSES } from '../editor/silence';
import {
  addSound,
  canSplitSound,
  deleteSound,
  duplicateSound,
  moveSound,
  SOUND_NAME,
  soundRange,
  splitSound,
  trimSound,
  type SoundKind,
  type Source,
} from '../editor/sounds';
import { reelFile } from '../editor/store';
import type { Put } from '../editor/titles';
import { useCaptionFont } from '../editor/useCaptionFont';
import { useKeyboardInset } from '../editor/useKeyboardInset';
import { usePauses } from '../editor/usePauses';
import { useReelExport } from '../editor/useReelExport';
import { useReelImages } from '../editor/useReelImages';
import { importText, useVideoImport } from '../editor/useVideoImport';
import { colors, size, space } from '../theme';
import { buildComposition, toFilePath } from '../video/composition';
import FinishScreen from './FinishScreen';

// 플레이어가 1ms 아래를 버려도 블록의 시작 경계를 넘도록 더하는 시간
const SEEK_MARGIN = 0.002;
// 쉬는 곳을 들어 볼 때 앞에서부터 재생하는 시간
const LEAD_IN = 1;

const NO_DRAW: FrameDrawer = () => {
  'worklet';
};

const toComposition = (project: Project) =>
  buildComposition(project, (file) => toFilePath(reelFile(project.id, file).uri));

const startOf = (project: Project, clipId: string) => clipRanges(project).find((r) => r.id === clipId)?.start ?? 0;

// 손가락을 떼기 전의 릴스. trim은 손잡이로 자르기, move는 미리보기에서 옮기기, value는 값 막대
type Draft = { kind: 'trim' | 'move' | 'value'; base: Project; next: Project };
// id가 없으면 새로 쓰는 글이다
type Writing = { kind: 'caption' | 'text'; id: string | null; text: string; version: number };
type Target = NonNullable<Selection>;

// 채팅 한 번. sent는 보낼 때의 릴스, made는 답으로 바꾼 릴스
type Talk = {
  key: number;
  me: string;
  target?: string;
  sent: Project;
  reply?: string;
  choices?: Choices | null;
  made?: Project;
};
const HISTORY_TURNS = 6;
// 채팅을 접은 동안 온 답을 보여 주는 시간
const SAID_MS = 4000;
// 자막 화면에서 영상 옆에 비우는 채팅 버튼의 자리
const CHAT_SIDE = size.chat + space.md;

const isIn = (project: Project, { type, id }: Target) => {
  const items = { clip: project.clips, caption: project.captions, overlay: project.overlays, sound: project.sounds };
  return items[type].some((item) => item.id === id);
};

type Props = {
  initial: Project;
  deal: Deal | null;
  // 완성본을 만들었을 때 부른다
  onExported: () => void;
  // 저장하지 못하면 알리고 다시 저장할 수 있게 기억한다
  onSave: (project: Project) => void;
  onBack: () => void;
};

export default function EditorScreen({ initial, deal, onExported, onSave, onBack }: Props) {
  const [history, setHistory] = useState<History<Project>>(() => createHistory(initial));
  const [selection, setSelection] = useState<Selection>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [titleSheet, setTitleSheet] = useState<TitleSheetKind | null>(null);
  const [soundSheet, setSoundSheet] = useState<'music' | 'effect' | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  // 이보다 오래 쉬는 곳을 찾고, 그중 지우지 않기로 한 곳을 뺀다
  const [shortest, setShortest] = useState(PAUSES[1]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [recordOpen, setRecordOpen] = useState(false);
  const [readingSound, setReadingSound] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  // 첫 화면에서 연 도구 화면
  const [tray, setTray] = useState<Tray>('home');
  // 더 보기를 열었으면 화면 옆에 보이는 도구의 수
  const [moreFrom, setMoreFrom] = useState<number | null>(null);
  const [captionsOpen, setCaptionsOpen] = useState(false);
  // 영상과 입력 칸이 놓인 높이. 고치는 자막이 입력 칸에 가리지 않게 영상을 올린다
  const [stageArea, setStageArea] = useState({ y: 0, width: 0, height: 0 });
  const [clipTop, setClipTop] = useState(0);
  const [sheetTop, setSheetTop] = useState<number | null>(null);
  // 자막 도구 대신 눈금 타임라인을 보인다
  const [timing, setTiming] = useState(false);
  // 미리보기에서 옮기는 동안에는 화면을 바꾸지 않는다
  const [heldMode, setHeldMode] = useState<Mode | null>(null);
  const [renaming, setRenaming] = useState(false);
  // 채팅을 연 화면. 고른 것이 바뀌어도 닫을 때까지 머문다
  const [chatFrom, setChatFrom] = useState<Mode | null>(null);
  // 채팅을 접은 동안 온 답
  const [said, setSaid] = useState<{ text: string; changed: boolean } | null>(null);
  const [talks, setTalks] = useState<Talk[]>([]);
  const [asking, setAsking] = useState(false);
  const [chatDraft, setChatDraft] = useState('');
  // 편집기의 크기, 영상 아래쪽의 높이, 그 안에서 컷 카드 줄이 놓인 자리
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [below, setBelow] = useState(0);
  const [strip, setStrip] = useState({ y: 0, height: 0 });
  const [readyFor, setReadyFor] = useState<VideoComposition | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [playerFailed, setPlayerFailed] = useState(false);

  const timeRef = useRef(0);
  // 재생 막대와 필름의 바늘이 화면을 다시 그리지 않고 따라가는 시각
  const clock = useSharedValue(0);
  const playingRef = useRef(false);
  const lastSeek = useRef(0);
  const readyForRef = useRef<VideoComposition | null>(null);
  const playerRef = useRef<ReelPlayerController | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);
  const timelineRef = useRef<TimelineHandle>(null);
  const draftRef = useRef<Draft | null>(null);
  // 미리보기에서 손가락으로 옮기는 것
  const held = useRef<Target | null>(null);

  const project = history.present;
  const total = totalDuration(project);
  const toast = useToast();
  const dialog = useDialog();
  const { fontMgr, failed: fontFailed } = useCaptionFont(attempt);
  const exporter = useReelExport();
  const { progress: importing, pick } = useVideoImport();
  const thumbUri = useCallback((name: string) => reelFile(initial.id, name).uri, [initial.id]);

  // 클립을 자르는 동안에는 미리보기에 잘리는 장면의 그림을 덮어서 영상은 그대로 둔다
  const trimmingClip = draft?.kind === 'trim' && selection?.type === 'clip';
  const shown = draft?.next ?? project;
  const drawn = trimmingClip ? project : shown;
  const { images, ready: imagesReady } = useReelImages(project);
  const chatting = chatFrom !== null;
  const mode = chatFrom ?? heldMode ?? modeOf(tray, selection);
  const keyboard = useKeyboardInset();
  const typing = chatting && !renaming && keyboard.inset !== null;
  const { bottom: safeBottom } = useSafeAreaInsets();
  // 화면 아래 여백은 이미 비워 두었으므로 키보드 높이에서 뺀다
  const chat = useChatWindow(chatting, room.height, typing ? Math.max(0, (keyboard.inset ?? 0) - safeBottom) : null);
  const pauses = usePauses(project, shortest);

  // 클립이 그대로면 composition 객체도 그대로 두어 자막만 고칠 때 플레이어를 다시 만들지 않는다
  const key = compositionKey(project);
  const projectRef = useRef(project);
  projectRef.current = project;
  const composition = useMemo(() => (exportOpen ? null : toComposition(projectRef.current)), [key, exportOpen]);

  const scene = useMemo(
    () => (fontMgr ? buildReelScene(drawn, { fontMgr, images }) : null),
    [drawn, fontMgr, images],
  );
  const drawFrame = useMemo(() => (scene ? createReelDrawer(scene) : NO_DRAW), [scene]);

  const live = useRef({ composition, total });
  live.current = { composition, total };
  const ready = composition !== null && readyFor === composition;
  const failed = playerFailed || fontFailed;
  const canvas = RATIO_SIZE[project.ratio];

  // 처음 상태로 되돌려도 저장하도록 마지막에 저장한 릴스와 견준다
  const savedProject = useRef(initial);
  useEffect(() => {
    if (history.present === savedProject.current) return;
    onSave(history.present);
    savedProject.current = history.present;
  }, [history.present]);

  // 아이폰의 무음 스위치를 켜도 릴스 소리를 낸다
  useEffect(() => {
    if (Platform.OS === 'ios') setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
  }, []);

  // 도구를 X로 닫으면 돌아갈 릴스
  const entry = useRef<Entry<Project>>({ present: initial });
  // 채팅으로 바꾼 편집은 도구를 X로 닫아도 남긴다
  const keepChat = useRef(false);
  useEffect(() => {
    entry.current = trackEntry(entry.current, project, keepChat.current ? 'home' : mode, tray, selection);
    keepChat.current = false;
  });

  const seekPlayer = useCallback((t: number) => {
    const current = live.current.composition;
    if (current && readyForRef.current === current) playerRef.current?.seekTo(t + SEEK_MARGIN);
  }, []);

  const moveTo = useCallback(
    (t: number) => {
      timeRef.current = t;
      clock.set(t);
      setTime(t);
      timelineRef.current?.jumpTo(t);
      seekPlayer(t);
    },
    [seekPlayer, clock],
  );

  // 편집, 되돌리기, 내보내기, 화면 나가기는 모두 이 함수를 먼저 부른다
  const pausePreview = useCallback(() => {
    const player = playerRef.current;
    if (playingRef.current && player) {
      timeRef.current = clampTime(player.currentTime, live.current.total);
      player.pause();
    }
    playingRef.current = false;
    setPlaying(false);
    clock.set(timeRef.current);
    setTime(timeRef.current);
  }, [clock]);

  const finishPlayback = useCallback(() => {
    playerRef.current?.pause();
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = live.current.total;
    clock.set(live.current.total);
    setTime(live.current.total);
  }, [clock]);

  // 재생 중 타임라인과 시각 표시를 플레이어 시각에 맞춘다
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    // 초, 컷, 자막이 바뀔 때만 화면을 다시 그린다
    const markOf = (t: number) =>
      `${Math.floor(t)}:${clipIndexAt(projectRef.current, t)}:${captionAt(projectRef.current, t)?.id}`;
    let mark = markOf(timeRef.current);
    const tick = () => {
      const player = playerRef.current;
      if (player && playingRef.current) {
        const t = clampTime(player.currentTime, live.current.total);
        timeRef.current = t;
        clock.set(t);
        timelineRef.current?.scrollToTime(t);
        if (markOf(t) !== mark) {
          mark = markOf(t);
          // 화면을 다시 그리는 동안 재생선이 멈추지 않게 한다
          startTransition(() => setTime(t));
        }
        if (t >= live.current.total && !player.isPlaying) {
          finishPlayback();
          return;
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, finishPlayback, clock]);

  const onPlayerReady = useCallback((current: VideoComposition) => {
    if (live.current.composition !== current) return;
    readyForRef.current = current;
    setReadyFor(current);
    playerRef.current?.seekTo(timeRef.current + SEEK_MARGIN);
  }, []);
  const onPlayerError = useCallback(() => {
    pausePreview();
    setPlayerFailed(true);
  }, [pausePreview]);

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (playingRef.current) {
      pausePreview();
      return;
    }
    if (timeRef.current >= total - 0.05) {
      timeRef.current = 0;
      clock.set(0);
      setTime(0);
      player.seekTo(0);
    }
    playingRef.current = true;
    setPlaying(true);
    player.play();
  };

  const onScrub = (t: number, final: boolean) => {
    timeRef.current = t;
    clock.set(t);
    setTime(t);
    if (final || Math.abs(t - lastSeek.current) >= FRAME_SECONDS) {
      lastSeek.current = t;
      seekPlayer(t);
    }
  };

  const commit = (next: Project) => setHistory((current) => applyEdit(current, next));

  const choose = (next: Selection) => {
    setSelection(next);
    setPanel(null);
    if (next?.type !== 'caption') setTiming(false);
  };
  const openTray = (next: Tray) => {
    pausePreview();
    choose(null);
    setTray(next);
  };
  const openCut = () => {
    pausePreview();
    choose({ type: 'clip', id: project.clips[clipIndexAt(project, timeRef.current)].id });
    setTray('cut');
  };
  // 컷이 없어졌으면 컷 화면을 닫는다
  const leaveCut = () => {
    choose(null);
    if (tray === 'cut') setTray('home');
  };
  const leaveTool = () => {
    pausePreview();
    if (recordOpen) closeRecord();
    setTray(closeMode(tray, selection));
    choose(null);
  };
  // 녹음 중이면 멈추고 넣는다
  const closeTool = () => (recordOpen && playing ? pausePreview() : leaveTool());

  const select = (next: Target, block: Range) => {
    pausePreview();
    choose(next);
    const t = timeForSelection(block, timeRef.current);
    // 재생선이 컷의 끝에 있으면 다음 컷에 놓인 것이다
    const beyond = next.type === 'clip' && project.clips[clipIndexAt(project, t)].id !== next.id;
    if (beyond) moveTo(block.start);
    else if (t !== timeRef.current) moveTo(t);
  };

  // 길이나 순서가 바뀌어도 보던 장면에 머문다
  const commitInPlace = (next: Project) => {
    const spot = spotAt(project, timeRef.current);
    commit(next);
    if (compositionKey(next) === compositionKey(project)) return;
    // 보던 컷이 없어졌으면 재생선을 그 자리에 둔다
    const kept = next.clips.some((c) => c.id === spot.clipId);
    moveTo(clampTime(kept ? spotTime(next, spot) : timeRef.current, totalDuration(next)));
  };

  // 도구를 열기 전으로 되돌리고 닫는다. 되돌린 것도 편집으로 남겨 실행 취소로 되살린다
  const cancelTool = () => {
    const before = entry.current.item ?? entry.current.tool;
    leaveTool();
    if (!before || before === project) return;
    commitInPlace(before);
    toast('고친 내용을 취소했어요');
  };

  const beginDraft = (kind: Draft['kind']) => {
    pausePreview();
    draftRef.current = { kind, base: project, next: project };
    setDraft(draftRef.current);
  };
  const updateDraft = (change: (base: Project) => Project) => {
    const current = draftRef.current;
    if (!current) return;
    draftRef.current = { ...current, next: change(current.base) };
    setDraft(draftRef.current);
  };
  const endDraft = () => {
    const current = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    return current && current.next !== current.base ? current : null;
  };

  const trimBy = (edge: Edge, seconds: number) => {
    if (!selection) return;
    const { type, id } = selection;
    updateDraft((base) => {
      if (type === 'clip') return trimClip(base, id, edge, seconds);
      if (type === 'caption') return trimCaption(base, id, edge, seconds);
      if (type === 'sound') return trimSound(base, id, edge, seconds);
      return updateOverlay(base, id, (o) => trimAnchor(base, o, edge, seconds));
    });
  };
  const slideBy = (seconds: number) => {
    if (!selection) return;
    const { type, id } = selection;
    updateDraft((base) =>
      type === 'sound' ? moveSound(base, id, seconds) : updateOverlay(base, id, (o) => moveAnchor(base, o, seconds)),
    );
  };
  const endTrim = () => {
    const done = endDraft();
    if (!done) return;
    commit(done.next);
    if (selection?.type !== 'clip') return;
    const range = clipRanges(done.next).find((r) => r.id === selection.id)!;
    const before = done.base.clips.find((c) => c.id === selection.id)!;
    const after = done.next.clips.find((c) => c.id === selection.id)!;
    moveTo(after.start !== before.start ? range.start : Math.max(range.start, range.end - FRAME_SECONDS));
  };

  const edit: Edit = {
    apply: (change) => {
      pausePreview();
      commitInPlace(change(project));
    },
    begin: () => beginDraft('value'),
    preview: updateDraft,
    end: () => {
      const done = endDraft();
      if (done) commitInPlace(done.next);
    },
  };

  // 지금 화면에 보이는 요소
  const boxes: Box[] = (scene?.overlays ?? [])
    .filter((item) => time >= item.start && time < item.end)
    .map(({ overlay, width, height }) => ({
      id: overlay.id,
      x: overlay.x * canvas.width,
      y: overlay.y * canvas.height,
      scale: overlay.scale,
      rotation: overlay.rotation,
      width,
      height,
    }));
  const captionShown = scene?.captions.find((c) => time >= c.start && time < c.end);
  const captionBox = (): Box | null => {
    if (!captionShown) return null;
    const { box } = captionFrame(captionShown.position, captionShown, canvas);
    const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    return { id: captionShown.id, ...center, scale: 1, rotation: 0, width: box.width, height: box.height };
  };
  const targetAt = (point: Point): Target | null => {
    const caption = captionBox();
    if (caption && hitBox([caption], point)) return { type: 'caption', id: caption.id };
    const id = hitBox(boxes, point);
    return id === null ? null : { type: 'overlay', id };
  };
  const placeOf = (target: Target): { place: Place; center: number } | null => {
    if (target.type === 'sound') return null;
    if (target.type === 'clip') {
      const index = clipIndexAt(project, timeRef.current);
      return project.clips[index].id === target.id ? { place: project.clips[index].frame, center: 0 } : null;
    }
    if (target.type === 'overlay') {
      const visible = boxes.some((box) => box.id === target.id);
      return visible ? { place: project.overlays.find((o) => o.id === target.id)!, center: 0.5 } : null;
    }
    if (captionShown?.id !== target.id) return null;
    const y = captionCenter(captionShown.position, captionShown.height, canvas.height);
    return { place: { x: 0.5, y, scale: 1, rotation: 0 }, center: 0.5 };
  };

  // 고른 것이 화면에 있으면 그것을, 없으면 손가락이 닿은 것을 옮긴다
  const grab = (point: Point) => {
    const touched = targetAt(point);
    // 컷 화면이 아니면 고른 컷을 옮기지 않는다
    const rest = mode !== 'cut' && selection?.type === 'clip' ? null : selection;
    const target = selection && selection.type !== 'clip' && placeOf(selection) ? selection : (touched ?? rest);
    const grip = target && placeOf(target);
    if (!target || !grip) return null;
    setHeldMode(mode);
    if (target.id !== selection?.id) choose(target);
    held.current = target;
    beginDraft('move');
    return grip;
  };
  const move = ({ x, y, scale, rotation }: Place) => {
    const target = held.current;
    if (!target) return;
    const { type, id } = target;
    updateDraft((base) => {
      if (type === 'caption') return editCaption(base, id, { position: Math.min(0.95, Math.max(0.05, y)) });
      const place = { x, y, scale, rotation };
      if (type === 'overlay') return updateOverlay(base, id, (o) => ({ ...o, ...place }));
      return updateClip(base, id, { frame: { ...base.clips.find((c) => c.id === id)!.frame, ...place } });
    });
  };
  const drop = () => {
    held.current = null;
    setHeldMode(null);
    const done = endDraft();
    if (done) commit(done.next);
  };
  const tap = (point: Point) => {
    if (playingRef.current) return pausePreview();
    const target = targetAt(point);
    // 고른 자막을 다시 누르면 문구를 고친다
    if (!chatting && target?.type === 'caption' && target.id === selection?.id && !panel) return onTool('text');
    if (target) return choose(target);
    // 빈 곳을 누르면 고른 요소를 놓고, 놓을 것이 없으면 재생한다
    if (selection?.type === 'overlay') choose(null);
    else togglePlay();
  };

  const add = (content: Content, put?: Put) => {
    const added = addOverlay(project, timeRef.current, content, put);
    commit(added.project);
    choose({ type: 'overlay', id: added.id });
    moveTo(timeForSelection(anchorRange(added.project, added.project.overlays.at(-1)!), timeRef.current));
  };
  const addPhoto = async () => {
    const photo = await pickPhoto(project.id).catch(() => undefined);
    if (photo) add({ kind: 'photo', ...photo });
    if (photo === undefined) dialog({ title: '사진을 열 수 없어요', body: '다른 사진을 골라 주세요.' });
  };
  const freeze = async () => {
    const t = timeRef.current;
    const index = clipIndexAt(project, t);
    const media = project.media.find((m) => m.id === project.clips[index].mediaId)!;
    try {
      const still = await freezeFrame(project.id, media, sourceTime(project, index, t));
      const added = addFreeze(project, t, still);
      commit(added.project);
      choose({ type: 'clip', id: added.id });
      moveTo(startOf(added.project, added.id));
    } catch {
      dialog({ title: '이 장면을 멈출 수 없어요', body: '재생선을 조금 옮기고 다시 눌러 주세요.' });
    }
  };
  const replace = async (id: string) => {
    const media = await pick(project.id, 1);
    if (!media || media.length === 0) return;
    const next = replaceClip(project, id, media[0]);
    commit(next);
    moveTo(startOf(next, id));
  };

  const placeSound = (kind: SoundKind, source: Source, at: number) => {
    // 파일을 읽는 동안 바뀐 릴스에 넣는다
    const added = addSound(projectRef.current, at, kind, source);
    commit(added.project);
    choose({ type: 'sound', id: added.id });
    moveTo(soundRange(added.project, added.id)!.start);
  };
  const addMusic = async (from: 'file' | 'video') => {
    setSoundSheet(null);
    try {
      const source = await pickMusic(project.id, from, () => setReadingSound('음악을 넣고 있어요'));
      if (source) placeSound('music', source, timeRef.current);
    } catch {
      dialog({
        title: '소리를 가져올 수 없어요',
        body: from === 'file' ? '다른 음악 파일을 골라 주세요.' : '소리가 있는 영상을 골라 주세요.',
      });
    } finally {
      setReadingSound(null);
    }
  };
  const addEffect = async (effect: Effect) => {
    setSoundSheet(null);
    placeSound('effect', await importEffect(project.id, effect), timeRef.current);
  };

  const openRecord = async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      dialog({
        title: '마이크를 쓸 수 없어요',
        body: '휴대폰 설정에서 마이크 권한을 허용해 주세요.',
        close: '닫기',
        action: { label: '설정 열기', onPress: () => Linking.openSettings() },
      });
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    choose(null);
    setRecordOpen(true);
  };
  const recordFrom = useRef(0);
  // 스피커로 나온 릴스 소리가 함께 녹음되지 않게 끈다
  const startRecord = () => {
    if (playerRef.current) playerRef.current.volume = 0;
    togglePlay();
    recordFrom.current = timeRef.current;
  };
  const closeRecord = () => {
    setRecordOpen(false);
    if (playerRef.current) playerRef.current.volume = 1;
    setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
  };
  const finishRecord = async (uri: string | null) => {
    closeRecord();
    setReadingSound('녹음을 넣고 있어요');
    try {
      if (uri === null) throw new Error('No recording');
      placeSound('voice', await importRecording(project.id, uri), recordFrom.current);
    } catch {
      dialog({ title: '녹음하지 못했어요', body: '다른 앱이 마이크를 쓰고 있는지 확인하고 다시 눌러 주세요.' });
    } finally {
      setReadingSound(null);
    }
  };

  const captionLines = (lines: Line[]) => {
    const next = placeLines(projectRef.current, lines);
    setAutoOpen(false);
    commit(next);
    choose(null);
    toast(`자막 ${next.captions.length}개를 넣었어요`);
  };

  // 카드 상세에서는 그 컷에서만 지우고, 다른 컷에 남은 곳을 알린다
  const cutSilence = (chosen: Pause[], here?: Pause) => {
    pausePreview();
    const next = cutPauses(project, chosen);
    commit(next);
    if (here) leaveCut();
    else openTray('home');
    moveTo(here ? startOf(next, here.clip.id) : 0);
    const left = here ? savedOf(pauses!.filter((one) => one !== here)).count : 0;
    toast(
      `쉬는 곳 ${savedOf(chosen).count}군데를 지웠어요`,
      ...(left > 0 ? [{ label: `다른 컷에 ${left}군데 더 있어요`, onPress: () => openTray('pauses') }] : []),
    );
  };
  const playFrom = (t: number) => {
    pausePreview();
    moveTo(Math.max(0, t));
    if (!ready) return;
    playingRef.current = true;
    setPlaying(true);
    playerRef.current?.play();
  };

  // 자막 화면에서는 재생선이 놓인 자막을 고른다
  const captionId = selection?.type === 'caption' ? selection.id : undefined;
  const following = mode === 'captions' && !draft && !writing && !panel && !timing;
  if (following) {
    // 다른 화면에서 자막을 눌러 왔으면 재생선이 자막을 벗어나도 이 화면에 머문다
    if (tray !== 'captions') setTray('captions');
    const id = captionAt(project, time)?.id;
    if (id !== captionId) setSelection(id === undefined ? null : { type: 'caption', id });
  }

  // 컷 화면과 화면 도구에서는 재생선이 놓인 컷을 고른다
  const timeClip = project.clips[clipIndexAt(project, time)].id;
  const followsClip =
    (mode === 'cut' && (!selection || (selection.type === 'clip' && !panel))) ||
    (mode === 'screen' && selection?.type === 'clip');
  if (followsClip && !draft && selection?.id !== timeClip) setSelection({ type: 'clip', id: timeClip });

  const selectCaption = (range: Range) => select({ type: 'caption', id: range.id }, range);
  const closeTiming = () => {
    const range = captionRanges(project).find((one) => one.id === captionId);
    // 시간을 맞추는 동안 재생선이 벗어났어도 그 자막으로 돌아온다
    if (range) selectCaption(range);
    setTiming(false);
  };
  const closePanel = () => {
    if (tray === 'screen') choose(null);
    else setPanel(null);
    // 전환을 보느라 재생선이 다음 컷에 가 있어도 고치던 컷에 머문다
    const range = mode === 'cut' ? clipRanges(project).find((one) => one.id === selection?.id) : undefined;
    if (range && range.id !== timeClip) moveTo(Math.max(range.start, range.end - FRAME_SECONDS));
  };

  const openPanel = (key: PanelKey) => {
    pausePreview();
    if (panel === key) return closePanel();
    const index = clipIndexAt(project, timeRef.current);
    if (!selection && (key === 'filter' || key === 'adjust')) setSelection({ type: 'clip', id: project.clips[index].id });
    setPanel(key);
  };
  // 클립 사이에 재생선을 두어 전환이 섞인 모습을 보인다
  const openTransition = (clipId: string) => {
    pausePreview();
    setSelection({ type: 'clip', id: clipId });
    setPanel('transition');
    moveTo(clipRanges(project).find((r) => r.id === clipId)!.end);
  };

  const addScenes = async () => {
    pausePreview();
    const media = await pick(project.id);
    if (!media || media.length === 0) return;
    const added = addMedia(project, media, timeRef.current);
    commit(added.project);
    choose(null);
    moveTo(startOf(added.project, added.firstId));
  };

  // 끝에 있는 버튼이라 마지막 컷 뒤에 넣는다
  const addAtEnd = () => {
    pausePreview();
    moveTo(total);
    addScenes();
  };

  // 재생선이 자막 위에 있으면 그 자막을 고친다
  const writeCaption = () => {
    pausePreview();
    const caption = captionAt(project, timeRef.current);
    if (caption) choose({ type: 'caption', id: caption.id });
    startCaption(caption?.id ?? null, caption?.text ?? '');
  };
  const startCaption = (id: string | null, text: string, base = project) => {
    pausePreview();
    draftRef.current = { kind: 'value', base, next: base };
    setDraft(draftRef.current);
    setWriting((was) => ({ kind: 'caption', id, text, version: (was?.version ?? 0) + 1 }));
  };
  // 고치는 자막이 시작하는 시각
  const writingAt = () =>
    captionRanges(project).find((range) => range.id === writing?.id)?.start ?? timeRef.current;
  // 지금 문구를 남기고 창을 연 채 옆 자막으로 간다
  const stepCaption = (step: -1 | 1, text: string) => {
    if (!writing) return;
    const at = writingAt();
    const next = writing.id
      ? editCaption(project, writing.id, { text })
      : addCaption(project, timeRef.current, text).project;
    const range = captionBeside(next, at, step);
    if (!range) return;
    commit(next);
    setSelection({ type: 'caption', id: range.id });
    moveTo(range.start);
    startCaption(range.id, next.captions.find((c) => c.id === range.id)!.text, next);
  };
  const reshapeCaption = (id: string, made: { project: Project; text: string }) => {
    commit(made.project);
    moveTo(writingAt());
    startCaption(id, made.text, made.project);
    return null;
  };
  const splitWriting = (id: string) => (text: string, cursor: number) => {
    const made = splitCaption(project, id, text, cursor);
    if (made === 'word') return '나눌 띄어쓰기가 없어요.';
    if (made === 'short') return '자막이 나오는 시간이 너무 짧아 나눌 수 없어요.';
    return reshapeCaption(id, made);
  };
  const joinWriting = (id: string) => (text: string) => {
    const made = joinCaption(project, id, text);
    return made ? reshapeCaption(id, made) : '이 컷에는 뒤에 이어 붙일 자막이 없어요.';
  };
  // 치는 글을 영상에 바로 보인다
  const previewCaption = (text: string) => {
    const id = writing?.id;
    if (text.trim() === '') return updateDraft((base) => base);
    updateDraft((base) => (id ? editCaption(base, id, { text }) : addCaption(base, timeRef.current, text).project));
  };
  const closeWriting = () => {
    endDraft();
    setWriting(null);
    setSheetTop(null);
  };

  const finishWriting = (text: string) => {
    if (!writing) return;
    closeWriting();
    if (writing.kind === 'text') {
      // 제목은 앞줄을 비우면 그 줄의 모양을 뺀다
      const trimmed = text.trim() === '' ? '' : overlay?.content.kind === 'title' ? text.trimEnd() : text.trim();
      if (writing.id === null) {
        if (trimmed !== '') add({ kind: 'text', text: trimmed, ...TEXT_DEFAULTS });
      } else if (trimmed !== '') commit(editContent(project, writing.id, { text: trimmed }));
      else {
        commit(deleteOverlay(project, writing.id));
        choose(null);
      }
      return;
    }
    if (writing.id !== null) {
      commit(editCaption(project, writing.id, { text }));
      if (text.trim() === '') choose(null);
      return;
    }
    const added = addCaption(project, timeRef.current, text);
    if (added.id === null) {
      if (text.trim() !== '') dialog({ title: '여기에는 자막을 넣을 자리가 없어요', body: '옆 자막을 줄이고 다시 넣어 주세요.' });
      return;
    }
    commit(added.project);
    choose({ type: 'caption', id: added.id });
    // 클립 끝에서 넣으면 자막이 재생선보다 앞에서 시작할 수 있다
    const range = captionRanges(added.project).find((r) => r.id === added.id)!;
    if (timeRef.current >= range.end) moveTo(range.start);
  };

  const onTool = (tool: ToolKey) => {
    pausePreview();
    setPanel(null);
    if (tool === 'silence') return openTray('pauses');
    if (tool === 'addCaption') return writeCaption();
    if (tool === 'autoCaption') return setAutoOpen(true);
    if (tool === 'addText') return setWriting({ kind: 'text', id: null, text: '', version: 0 });
    if (tool === 'addSticker') return setStickerOpen(true);
    if (tool === 'addTitle') return setTitleSheet('title');
    if (tool === 'addTag') return setTitleSheet('tag');
    if (tool === 'addPhoto') return void addPhoto();
    if (tool === 'addBlur') return add({ kind: 'blur', shape: 'circle' });
    if (tool === 'addMusic') return setSoundSheet('music');
    if (tool === 'addEffect') return setSoundSheet('effect');
    if (tool === 'record') return void openRecord();
    if (tool === 'freeze') return void freeze();
    if (tool === 'cover') {
      commit({ ...project, cover: spotAt(project, timeRef.current) });
      toast('이 장면을 커버로 정했어요');
      return;
    }
    if (selection?.type === 'sound') {
      const { id } = selection;
      if (tool === 'split' || tool === 'duplicate') {
        const made = tool === 'split' ? splitSound(project, id, timeRef.current) : duplicateSound(project, id);
        commit(made.project);
        choose({ type: 'sound', id: made.id });
        moveTo(soundRange(made.project, made.id)!.start);
      }
      if (tool === 'delete') {
        commit(deleteSound(project, id));
        choose(null);
      }
      return;
    }
    if (tool === 'split') {
      const next = splitClip(project, timeRef.current);
      commit(next);
      choose({ type: 'clip', id: next.clips[clipIndexAt(next, timeRef.current)].id });
      return;
    }
    if (tool === 'cutStart' || tool === 'cutEnd') {
      const side = tool === 'cutStart' ? 'start' : 'end';
      const next = cutClip(project, timeRef.current, side);
      const range = clipRanges(next)[clipIndexAt(project, timeRef.current)];
      commit(next);
      moveTo(side === 'start' ? range.start : range.end - FRAME_SECONDS);
      return;
    }
    if (tool === 'merge') {
      const merged = mergeClip(project, timeRef.current, selection?.id);
      if (!merged) {
        dialog({
          title: '이어지는 클립이 없어요',
          body: '한 영상을 나눈 클립끼리 붙어 있을 때 합칠 수 있어요. 사이를 잘랐으면 손잡이로 다시 늘리고, 순서를 바꿨으면 제자리로 옮겨 주세요.',
        });
        return;
      }
      commit(merged.project);
      choose({ type: 'clip', id: merged.id });
      return;
    }
    if (selection === null) return;
    const { id } = selection;
    if (selection.type === 'caption') {
      if (tool === 'text') {
        startCaption(id, project.captions.find((c) => c.id === id)!.text);
      }
      if (tool === 'timing') setTiming(true);
      if (tool === 'delete') {
        commit(deleteCaption(project, id));
        choose(null);
      }
      return;
    }
    if (selection.type === 'overlay') {
      const { content } = project.overlays.find((o) => o.id === id)!;
      if (tool === 'text' && (content.kind === 'text' || content.kind === 'title')) setWriting({ kind: 'text', id, text: content.text, version: 0 });
      if (tool === 'raise') commit(raiseOverlay(project, id));
      if (tool === 'duplicate') {
        const copied = duplicateOverlay(project, id);
        commit(copied.project);
        choose({ type: 'overlay', id: copied.id });
      }
      if (tool === 'delete') {
        commit(deleteOverlay(project, id));
        choose(null);
      }
      return;
    }
    if (tool === 'replace') return void replace(id);
    if (tool === 'duplicate') {
      const copied = duplicateClip(project, id);
      commit(copied.project);
      choose({ type: 'clip', id: copied.id });
      moveTo(startOf(copied.project, copied.id));
    }
    if (tool === 'forward' || tool === 'backward') {
      const next = moveClip(project, id, tool === 'forward' ? -1 : 1);
      commit(next);
      moveTo(startOf(next, id));
    }
    if (tool === 'delete') {
      const index = project.clips.findIndex((c) => c.id === id);
      const next = deleteClip(project, id);
      commit(next);
      leaveCut();
      moveTo(clipRanges(next)[Math.min(index, next.clips.length - 1)].start);
    }
  };

  const step = (change: (h: History<Project>) => History<Project>) => {
    pausePreview();
    const next = change(history);
    setHistory(next);
    const t = clampTime(timeRef.current, totalDuration(next.present));
    if (selection && !isIn(next.present, selection)) {
      // 컷을 다듬고 있었으면 재생선이 놓인 컷을 이어서 다듬는다
      const { id } = next.present.clips[clipIndexAt(next.present, t)];
      choose(selection.type === 'clip' ? { type: 'clip', id } : null);
    }
    moveTo(t);
  };

  const target = targetOf(project, selection);
  const targetName = target && ('cut' in target ? `컷 ${target.cut}` : `자막 ${target.caption}`);
  const ask = async (request: string) => {
    pausePreview();
    const key = Date.now();
    const sent = project;
    const past = talks.flatMap(({ me, reply }) => (reply ? [{ me, reply }] : [])).slice(-HISTORY_TURNS);
    const input = chatInput(sent, selection, timeRef.current, deal?.reelGuide ?? null);
    setTalks((all) => [...all, { key, me: request, target: targetName ?? undefined, sent }]);
    setChatDraft('');
    setAsking(true);
    const asked = await askChat({ request, history: past, ...input });
    setAsking(false);
    if ('error' in asked) {
      setTalks((all) => all.filter((talk) => talk.key !== key));
      setChatDraft((now) => now || request);
      toast(asked.error);
      return;
    }
    const { reply, edits, choices } = asked.answer;
    // 기다리는 동안 손으로 바꾼 릴스에 이어서 바꾼다
    const before = projectRef.current;
    const { project: next, missed } = applyEdits(before, sent, edits);
    const changed = JSON.stringify(next) !== JSON.stringify(before);
    if (changed) latest.current.commitChat(next);
    let said = reply;
    if (edits.length > 0 && !changed) said = '그렇게는 바꿀 수 없어서 그대로 두었어요.';
    else if (missed > 0) said = `${reply} 바꿀 수 없는 ${missed}가지는 그대로 두었어요.`;
    if (!latest.current.chatting) setSaid({ text: said, changed });
    setTalks((all) =>
      all.map((talk) => (talk.key === key ? { ...talk, reply: said, choices, made: changed ? next : undefined } : talk)),
    );
  };
  // 답을 받았을 때의 화면 상태로 바꾼다
  const latest = useRef({ chatting, commitChat: (_next: Project) => {} });
  latest.current.chatting = chatting;
  latest.current.commitChat = (next) => {
    pausePreview();
    keepChat.current = true;
    commitInPlace(next);
    if (selection && !isIn(next, selection)) choose(null);
  };
  const choiceId = ({ sent, choices }: Talk) => choices && captionIds(sent)[choices.caption - 1];
  const chooseText = (key: number, text: string) => {
    const id = choiceId(talks.find((talk) => talk.key === key)!);
    const range = captionRanges(project).find((one) => one.id === id);
    if (!range) return toast('이 자막은 지워졌어요');
    pausePreview();
    const next = editCaption(project, range.id, { text });
    keepChat.current = JSON.stringify(next) !== JSON.stringify(project);
    commit(next);
    moveTo(timeForSelection(range, timeRef.current));
  };
  const chatLines = talks.flatMap((talk): ChatLine[] => {
    const { key, me, reply, choices, made } = talk;
    const mine: ChatLine = { key, from: 'me', text: me, target: talk.target };
    if (reply === undefined) return [mine];
    const text = made && isUndone(history, made) ? '되돌린 편집이에요.' : reply;
    const current = project.captions.find((c) => c.id === choiceId(talk))?.text;
    const options = choices?.texts.map((one) => ({ text: one, chosen: one === current }));
    return [mine, { key: key + 0.5, from: 'ai', text, choices: options }];
  });
  const onCard = (id: string) => {
    const range = clipRanges(project).find((one) => one.id === id)!;
    const here = project.clips[clipIndexAt(project, time)].id === id;
    if (mode === 'home') return here ? openCut() : select({ type: 'clip', id }, range);
    if (here) return;
    pausePreview();
    moveTo(range.start);
  };
  const openChat = () => {
    pausePreview();
    setSaid(null);
    setChatFrom(mode);
  };
  const closeChat = () => {
    Keyboard.dismiss();
    setChatFrom(null);
  };
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  const startExport = () => {
    if (!fontMgr) return;
    choose(null);
    setExportOpen(true);
    exporter.run({ project, composition: toComposition(project), assets: { fontMgr, images } });
  };

  // 협찬 조건에서 빠진 것만 알리고, 앱이 볼 수 없는 장면은 넣었는지 묻는다
  const askScenes = () => {
    const guide = deal?.reelGuide;
    const scenes = guide ? scenesLeft(guide, project) : [];
    if (!guide || scenes.length === 0) return startExport();
    // 답한 것은 실행 취소에 남기지 않는다
    const answer = (change: typeof confirmScenes) => () => {
      setHistory((now) => ({ ...now, present: change(guide, now.present) }));
      startExport();
    };
    dialog({
      title: '이 장면을 넣었나요?',
      body: scenes.join('\n'),
      other: { label: '그대로 내보내기', onPress: answer(skipScenes) },
      action: { label: '넣었어요', onPress: answer(confirmScenes) },
    });
  };
  const checkExport = () => {
    pausePreview();
    const guide = deal?.reelGuide;
    const missing = guide ? missingOf(guide, project) : [];
    if (!guide || missing.length === 0) return askScenes();
    dialog({
      title: '협찬 조건을 확인해 주세요',
      body: missing.join('\n'),
      other: {
        label: '그대로 내보내기',
        onPress: () => {
          setHistory((now) => ({ ...now, present: skipMissing(guide, now.present) }));
          askScenes();
        },
      },
      action: { label: '자막 고치기', onPress: () => openTray('captions') },
    });
  };

  const exported = exporter.state.status === 'done';
  useEffect(() => {
    if (exported) onExported();
    // 완성본이 생긴 순간에만 부른다
  }, [exported]);

  // 저장하는 동안 편집으로 돌아갔으면 완성 화면을 띄우지 않는다
  const saved = exporter.saveState === 'saved';
  useEffect(() => {
    if (saved && exportOpen) setFinishing(true);
  }, [saved]);

  const exportBusy = exporter.state.status === 'idle' || exporter.state.status === 'exporting';
  const leave = () => {
    pausePreview();
    onBack();
  };
  const closeOnBack = () => {
    if (importing || readingSound) return;
    if (finishing) setFinishing(false);
    else if (exportOpen) {
      if (!exportBusy) setExportOpen(false);
    } else if (renaming) setRenaming(false);
    else if (writing) closeWriting();
    else if (stickerOpen) setStickerOpen(false);
    else if (titleSheet) setTitleSheet(null);
    else if (soundSheet) setSoundSheet(null);
    else if (autoOpen) setAutoOpen(false);
    else if (captionsOpen) setCaptionsOpen(false);
    else if (recordOpen) {
      // 녹음 중이면 멈추고 넣는다
      if (playing) pausePreview();
      else closeRecord();
    }
    else if (panel) closePanel();
    else if (moreFrom !== null) setMoreFrom(null);
    else if (timing) closeTiming();
    else if (chatting) closeChat();
    else if (mode !== 'home') closeTool();
    else leave();
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeOnBack();
      return true;
    });
    return () => subscription.remove();
  });

  let sceneTime = Math.min(time, total - FRAME_SECONDS);
  let leadSeconds = 0;
  if (trimmingClip) {
    const before = draft.base.clips.find((c) => c.id === selection.id)!;
    const after = draft.next.clips.find((c) => c.id === selection.id)!;
    const range = clipRanges(draft.next).find((r) => r.id === selection.id)!;
    leadSeconds = (after.start - before.start) / after.speed;
    if (leadSeconds !== 0) sceneTime = range.start;
    else if (after.end !== before.end) sceneTime = range.end - FRAME_SECONDS;
  }

  // 재생 중에는 시각 표시가 1초에 한 번만 바뀌어 테두리를 숨긴다
  let frame: Box | null = null;
  if (!playing && selection?.type === 'overlay') frame = boxes.find((box) => box.id === selection.id) ?? null;
  if (!playing && selection?.type === 'caption' && captionShown?.id === selection.id) frame = captionBox();
  const moving = draft?.kind === 'move' ? selection : null;
  const movingClip = moving?.type === 'clip' ? shown.clips.find((c) => c.id === moving.id) : undefined;
  const centered = movingClip
    ? { x: movingClip.frame.x === 0, y: movingClip.frame.y === 0 }
    : moving && frame
      ? { x: moving.type === 'overlay' && frame.x === canvas.width / 2, y: frame.y === canvas.height / 2 }
      : null;

  // 고른 컷이 없으면 재생선이 놓인 컷
  const cutClipOf = (from: Project) =>
    from.clips.find((c) => selection?.type === 'clip' && c.id === selection.id) ??
    from.clips[clipIndexAt(from, Math.min(time, total))];
  const current = cutClipOf(project);
  const currentMedia = project.media.find((m) => m.id === current.mediaId)!;
  const currentIndex = project.clips.indexOf(current);
  // 앞을 자르는 동안에는 바늘을 숨겨서 시작 시각은 자르기 전 값이면 된다
  const currentStart = startOf(project, current.id);

  // 첫 화면에서 영상 양옆에 보이는 컷
  const neighborOf = (step: -1 | 1) => {
    const near = project.clips[clipIndexAt(project, Math.min(time, total)) + step];
    if (!near) return null;
    const start = startOf(project, near.id);
    return {
      scene: thumbUri(sceneAt(project, start)),
      onPress: () => {
        pausePreview();
        if (selection?.type === 'clip') choose({ type: 'clip', id: near.id });
        moveTo(start);
      },
    };
  };

  const stepCut = (step: -1 | 1) => {
    const near = project.clips[currentIndex + step];
    if (!near) return null;
    return () => {
      pausePreview();
      choose({ type: 'clip', id: near.id });
      moveTo(startOf(project, near.id));
    };
  };

  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;
  const tools = toolsOf({
    project,
    selection,
    can: {
      splitSound: selection?.type === 'sound' && canSplitSound(project, selection.id, time),
      cutStart: canCut(project, time, 'start'),
      cutEnd: canCut(project, time, 'end'),
      silence: currentMedia.kind === 'video',
    },
    onTool,
    onPanel: openPanel,
  });
  const cutTools = tools.cut(current.id);
  const homeTools = [
    { label: '컷', icon: Scissors, onPress: openCut },
    { label: '자막', icon: Captions, onPress: () => openTray('captions') },
    { label: '소리', icon: Music, onPress: () => openTray('sound') },
    { label: '꾸미기', icon: Sticker, onPress: () => openTray('deco') },
    { label: '화면', icon: Blend, onPress: () => openTray('screen') },
  ];

  const found = savedOf(pauses ?? []).count;
  // 카드 상세에 펼친 컷의 쉬는 곳
  const here = pauses?.find((one) => one.clip.id === current.id);
  const hereChosen = here ? chosenOf([here], skipped) : [];
  const hereSaved = savedOf(hereChosen);
  const overlay = selection?.type === 'overlay' ? project.overlays.find((o) => o.id === selection.id) : undefined;
  const sound = selection?.type === 'sound' ? project.sounds.find((item) => item.id === selection.id) : undefined;
  const heading: Record<Exclude<Mode, 'home'>, Pick<Parameters<typeof ToolTopBar>[0], 'title' | 'sub' | 'steps'>> = {
    pauses: { title: '쉬는 곳', sub: found > 0 ? `${found}군데 찾음` : undefined },
    cut: {
      title: `${currentIndex + 1}번째 컷`,
      sub: `모두 ${project.clips.length}개`,
      steps: project.clips.length > 1 ? { name: '컷', before: stepCut(-1), after: stepCut(1) } : undefined,
    },
    captions: { title: '자막', sub: project.captions.length > 0 ? `${project.captions.length}개` : undefined },
    sound: { title: sound ? SOUND_NAME[sound.kind] : '소리' },
    deco: { title: overlay ? overlayName(overlay.content) : '꾸미기' },
    screen: { title: '화면' },
  };
  const besideChat = mode === 'captions' && !timing;
  // 고치는 자막의 아래쪽이 입력 칸 위로 나오도록 영상을 올리는 거리
  let lift = 0;
  if (writing?.kind === 'caption' && sheetTop !== null) {
    const box = captionBox();
    const bottom = box ? (box.y + box.height / 2) / canvas.height : 7 / 8;
    const videoHeight = Math.min(
      stageArea.height - 4 * space.xs,
      ((stageArea.width - space.lg - (besideChat ? CHAT_SIDE : space.sm)) * canvas.height) / canvas.width,
    );
    const middle = clipTop + stageArea.y + stageArea.height / 2;
    lift = Math.max(0, middle + (bottom - 1 / 2) * videoHeight + space.lg - sheetTop);
  }

  // 글자와 스티커를 옮기는 동안 릴스 버튼에 가리는지 보인다
  const covers = selection?.type === 'caption' || (overlay !== undefined && overlay.content.kind !== 'blur');
  const placing = draft?.kind === 'move' || panel === 'position' || panel === 'place';
  const reels = project.ratio === '9:16' && covers && placing && frame ? { under: underReels(frame, canvas) } : null;

  const inOrder = captionRanges(project).map(({ id }) => id);
  const captionOrder = inOrder.indexOf(writing?.id ?? '') + 1;

  const canChat = mode === 'home' || mode === 'cut' || besideChat;
  // 첫 화면은 컷 카드 줄의 가운데에, 도구 화면은 영상의 아래쪽 끝에 맞춘다. 컷 화면은 옆의 세로 도구와 줄을 맞춘다
  const chatAnchor =
    mode === 'home'
      ? { right: space.lg, bottom: below - strip.y - (strip.height + size.chat) / 2 }
      : { right: mode === 'cut' ? space.sm + (ITEM_WIDTH - size.chat) / 2 : space.lg, bottom: below + 2 * space.xs };
  // 말풍선은 영상과 버튼을 가리지 않게 재생 막대에 겹친다
  const sayAt = mode === 'home' ? { bottom: below - size.playbar } : { top: room.height - below };
  const { progress, height: chatHeight, keyboard: chatLift } = chat;
  // 창이 커지면서 영상 자리를 가리는 높이
  const stageCovered = useDerivedValue(
    () => Math.max(0, chatHeight.value + chatLift.value + EDGE + space.xs - below) * Math.min(1, Math.max(0, progress.value)),
  );
  // 자막 화면에서는 버튼 자리만큼 왼쪽에 있던 영상을 가운데로 옮긴다
  const stageShift = useDerivedValue(() => (besideChat ? ((CHAT_SIDE - space.lg) / 2) * progress.value : 0));
  const railRoom = useAnimatedStyle(() => ({
    marginBottom: stageCovered.value + interpolate(progress.value, [0, 1], [size.chat + space.sm, 0], 'clamp'),
  }));
  const covered = useAnimatedStyle(() => ({ opacity: interpolate(progress.value, [0, 0.7], [1, 0], 'clamp') }));

  const timeline = (
    <Timeline
      ref={timelineRef}
      project={shown}
      time={time}
      playing={playing}
      selection={selection}
      leadSeconds={leadSeconds}
      thumbUri={thumbUri}
      onSelect={select}
      onClear={() => choose(null)}
      onScrubStart={pausePreview}
      onScrub={onScrub}
      onTrimStart={() => beginDraft('trim')}
      onTrim={trimBy}
      onSlide={slideBy}
      onTrimEnd={endTrim}
      onTransition={openTransition}
      onAddVideo={addAtEnd}
    />
  );

  const cover = exporter.cover ?? thumbUri(sceneAt(project, coverTime(project)));
  const aspect = canvas.width / canvas.height;
  if (finishing && exporter.state.status === 'done') {
    return (
      <Arrived.Provider value>
        <FinishScreen path={exporter.state.path} cover={cover} aspect={aspect} onNext={leave} />
      </Arrived.Provider>
    );
  }

  return (
    <SafeAreaView
      ref={keyboard.ref}
      onLayout={keyboard.onLayout}
      style={styles.safe}
      edges={['bottom', 'left', 'right']}
    >
      <View
        style={styles.fill}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setRoom({ width, height });
        }}
      >
        {mode === 'home' ? (
          <TopBar
            name={project.name}
            due={deal ? deal.due : null}
            canExport={fontMgr !== null && imagesReady && !failed}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={() => step(undo)}
            onRedo={() => step(redo)}
            onBack={leave}
            onRename={() => {
              pausePreview();
              setRenaming(true);
            }}
            onExport={checkExport}
          />
        ) : (
          <ToolTopBar
            {...heading[mode]}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={() => step(undo)}
            onRedo={() => step(redo)}
            onClose={() => {
              closeChat();
              cancelTool();
            }}
            onDone={
              mode === 'cut' || mode === 'pauses'
                ? undefined
                : () => {
                    closeChat();
                    closeTool();
                  }
            }
          />
        )}
        <View
          style={[styles.clip, styles.fill]}
          onLayout={(e) => setClipTop(e.nativeEvent.layout.y)}
        >
          <View style={[styles.fill, { transform: [{ translateY: -lift }] }]}>
            <View
              style={[styles.stage, mode === 'home' && styles.stageHome, besideChat && styles.stageBeside]}
              onLayout={(e) => {
                const { y, width, height } = e.nativeEvent.layout;
                setStageArea({ y, width, height });
              }}
            >
              <View style={styles.fill}>
                <Preview
                  playerKey={String(attempt)}
                  composition={failed ? null : composition}
                  drawFrame={drawFrame}
                  canvas={canvas}
                  scene={thumbUri(sceneAt(shown, sceneTime))}
                  coverScene={!ready || (trimmingClip && draft.next !== draft.base)}
                  failed={failed}
                  playerRef={playerRef}
                  redrawRef={redrawRef}
                  onRetry={() => {
                    setPlayerFailed(false);
                    setAttempt((n) => n + 1);
                  }}
                  selected={frame}
                  centered={centered}
                  reels={reels}
                  before={mode === 'home' ? neighborOf(-1) : null}
                  after={mode === 'home' ? neighborOf(1) : null}
                  covered={stageCovered}
                  shift={stageShift}
                  onTap={tap}
                  onGrab={grab}
                  onMove={move}
                  onDrop={drop}
                  onReady={onPlayerReady}
                  onError={onPlayerError}
                  onComplete={finishPlayback}
                />
              </View>
              {mode === 'cut' && (
                <Animated.View style={railRoom}>
                  <Rail
                    tools={cutTools.main}
                    onMore={(shown) => {
                      pausePreview();
                      setPanel(null);
                      setMoreFrom(shown);
                    }}
                  />
                </Animated.View>
              )}
            </View>
          </View>
        </View>
        <Animated.View
          style={covered}
          pointerEvents={chatting ? 'none' : 'auto'}
          importantForAccessibility={chatting ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={chatting}
          onLayout={(e) => setBelow(e.nativeEvent.layout.height)}
        >
          <PlaybackBar
            clock={clock}
            total={totalDuration(shown)}
            clips={clipRanges(shown)}
            playing={playing}
            canPlay={ready && !failed}
            onToggle={togglePlay}
            onScrubStart={pausePreview}
            onScrub={onScrub}
          />
          {(mode === 'home' || mode === 'screen') && (
            <View
              onLayout={(e) => {
                const { y, height } = e.nativeEvent.layout;
                setStrip({ y, height });
              }}
            >
              <CutStrip
                project={project}
                currentId={project.clips[clipIndexAt(project, time)].id}
                thumbUri={thumbUri}
                onOpen={onCard}
                onPlace={(id, index) => {
                  const next = placeClip(project, id, index);
                  commit(next);
                  moveTo(startOf(next, id));
                }}
                onAdd={addAtEnd}
                clear={mode === 'home'}
              />
            </View>
          )}
          {mode === 'home' && (
            <View style={styles.work}>
              {found > 0 && (
                <View style={styles.pauses}>
                  <Button label={`쉬는 곳 ${found}군데`} kind="secondary" small onPress={() => openTray('pauses')} />
                </View>
              )}
              <Dock tools={homeTools} />
            </View>
          )}
          {mode === 'cut' && (
            <TrimBar
              key={current.id}
              clip={cutClipOf(shown)}
              media={currentMedia}
              start={currentStart}
              clock={clock}
              canSplit={canSplit(project, time)}
              canDelete={project.clips.length > 1}
              thumbUri={thumbUri}
              pauses={(here?.cuts ?? []).map((cut) => ({ ...cut, on: !skipped.includes(pauseKey(current, cut)) }))}
              cutLabel={
                here
                  ? hereSaved.count > 0
                    ? `쉬는 곳 ${hereSaved.count}군데, ${hereSaved.seconds.toFixed(1)}초 지우기`
                    : '지울 곳을 골라 주세요'
                  : null
              }
              onPause={(cut) => {
                const key = pauseKey(current, cut);
                setSkipped((now) => (now.includes(key) ? now.filter((one) => one !== key) : [...now, key]));
              }}
              onCutPauses={() => cutSilence(hereChosen, here)}
              onTrimStart={() => beginDraft('trim')}
              onTrim={trimBy}
              onTrimEnd={endTrim}
              onScrubStart={pausePreview}
              onScrub={onScrub}
              onSplit={() => onTool('split')}
              onDelete={() => onTool('delete')}
              onDone={closeTool}
            />
          )}
          {mode === 'captions' && !timing && (
            <>
              <CaptionBar
                project={project}
                time={time}
                selectedId={captionId}
                onSelect={selectCaption}
                onOpen={() => {
                  pausePreview();
                  setCaptionsOpen(true);
                }}
              />
              <ToolBar id={captionId ? 'caption' : mode} tools={tools.captions} />
            </>
          )}
          {mode === 'captions' && timing && (
            <>
              {timeline}
              <View style={styles.action}>
                <Button label="시간 맞추기 끝내기" kind="secondary" onPress={closeTiming} />
              </View>
            </>
          )}
          {(mode === 'sound' || mode === 'deco') && timeline}
          {mode === 'sound' && <ToolBar id={selection?.id ?? mode} tools={tools.sound} />}
          {mode === 'deco' && <ToolBar id={selection?.id ?? mode} tools={tools.deco} />}
          {mode === 'screen' && <ToolBar id={mode} tools={tools.screen} />}
        </Animated.View>
        {mode === 'pauses' && (
          <PauseList
            project={project}
            pauses={pauses}
            skipped={skipped}
            shortest={shortest}
            thumbUri={thumbUri}
            onShortest={setShortest}
            onSkip={setSkipped}
            onPlay={(t) => playFrom(t - LEAD_IN)}
            onCut={(chosen) => cutSilence(chosen)}
          />
        )}
        {canChat && below > 0 && (
          <ChatWindow
            motion={chat}
            width={room.width}
            anchor={chatAnchor}
            mood={asking ? 'think' : said?.changed ? 'happy' : 'smile'}
            said={said && said.text}
            sayAt={sayAt}
            onOpen={openChat}
            onClose={closeChat}
          >
            <ChatPanel
              lines={chatLines}
              target={targetName}
              hints={targetName ? ['자막 짧게', '1초 줄여 줘'] : ['자막 전부 조금 위로', '마지막 컷 맨 앞으로']}
              busy={asking}
              draft={chatDraft}
              away={chat.moving}
              seat={chat.seat}
              onDraft={setChatDraft}
              onSend={ask}
              onChoose={(key, text) => chooseText(Math.floor(key), text)}
              onClearTarget={() => choose(null)}
              onNeed={chat.need}
            />
          </ChatWindow>
        )}
      </View>
      {moreFrom !== null && mode === 'cut' && (
        <MoreSheet
          title={`${currentIndex + 1}번째 컷 도구`}
          groups={[{ name: '자주 쓰는 도구', tools: cutTools.main.slice(moreFrom) }, ...cutTools.more].filter(
            ({ tools }) => tools.length > 0,
          )}
          onClose={() => setMoreFrom(null)}
        />
      )}
      {panel && (
        <View style={styles.panel}>
          <Panel
            key={`${panel}:${selection?.id}`}
            panel={panel}
            project={shown}
            selection={selection}
            scene={thumbUri(sceneAt(project, sceneTime))}
            fontMgr={fontMgr}
            edit={edit}
            onPanel={setPanel}
            onClose={closePanel}
          />
        </View>
      )}

      {recordOpen && (
        <View style={styles.panel}>
          <RecordPanel
            canRecord={ready && !failed}
            playing={playing}
            onStart={startRecord}
            onStop={pausePreview}
            onRecorded={finishRecord}
            onClose={closeRecord}
          />
        </View>
      )}

      {writing && (
        <TextSheet
          title={writing.kind === 'text' ? overlay ? overlayName(overlay.content) : '텍스트' : captionOrder > 0 ? `자막 ${captionOrder}/${inOrder.length}` : '새 자막'}
          placeholder={writing.kind === 'text' ? '화면에 놓을 글을 입력해요' : '자막 문구를 입력해요'}
          multiline
          initialText={writing.text}
          clear={writing.kind === 'caption'}
          steps={
            writing.kind === 'caption'
              ? {
                  version: writing.version,
                  before: captionBeside(project, writingAt(), -1) !== undefined,
                  after: captionBeside(project, writingAt(), 1) !== undefined,
                  onStep: stepCaption,
                  onSplit: writing.id ? splitWriting(writing.id) : undefined,
                  onJoin: writing.id ? joinWriting(writing.id) : undefined,
                }
              : undefined
          }
          onChange={writing.kind === 'caption' ? previewCaption : undefined}
          onTop={setSheetTop}
          onDone={finishWriting}
          onClose={closeWriting}
        />
      )}
      {stickerOpen && (
        <StickerSheet
          onPick={(content) => {
            setStickerOpen(false);
            add(content);
          }}
          onClose={() => setStickerOpen(false)}
        />
      )}
      {titleSheet && fontMgr && (
        <TitleSheet
          kind={titleSheet}
          fontMgr={fontMgr}
          onPick={({ design, sample, rotation, put }) => {
            setTitleSheet(null);
            add({ kind: 'title', design, text: sample }, { rotation, ...put });
          }}
          onClose={() => setTitleSheet(null)}
        />
      )}
      {soundSheet && (
        <SoundSheet
          kind={soundSheet}
          onPickMusic={addMusic}
          onPickEffect={addEffect}
          onClose={() => setSoundSheet(null)}
        />
      )}
      {captionsOpen && (
        <CaptionSheet
          project={project}
          selectedId={captionId}
          onSelect={(range) => {
            setCaptionsOpen(false);
            selectCaption(range);
          }}
          onAuto={() => {
            setCaptionsOpen(false);
            setAutoOpen(true);
          }}
          onAdd={() => {
            setCaptionsOpen(false);
            writeCaption();
          }}
          onClose={() => setCaptionsOpen(false)}
        />
      )}
      {autoOpen && (
        <AutoCaptionSheet
          project={project}
          hint={deal ? [deal.brand, ...(deal.reelGuide?.phrases ?? [])] : []}
          onMade={captionLines}
          onClose={() => setAutoOpen(false)}
        />
      )}
      {renaming && (
        <TextSheet
          title="릴스 이름"
          placeholder="이름을 입력해요"
          initialText={project.name}
          onDone={(text) => {
            setRenaming(false);
            const name = text.trim();
            if (name !== '' && name !== project.name) commit({ ...project, name });
          }}
          onClose={() => setRenaming(false)}
        />
      )}
      {exportOpen && (
        <ExportSheet
          state={exporter.state}
          saveState={exporter.saveState}
          coverState={exporter.coverState}
          cover={cover}
          aspect={aspect}
          canSaveCover={exporter.cover !== null}
          note={deal && '올릴 때 캡션 첫 줄에\n#광고를 적어 주세요'}
          onSave={exporter.save}
          onSaveCover={exporter.saveCover}
          onShare={exporter.share}
          onRetry={exporter.retry}
          onClose={() => setExportOpen(false)}
        />
      )}
      {importing && <ImportOverlay text={importText(importing)} />}
      {readingSound && <ImportOverlay text={readingSound} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  // 올린 영상이 위쪽 막대를 가리지 않게 자른다
  clip: { overflow: 'hidden' },
  fill: { flex: 1 },
  stage: {
    flex: 1,
    flexDirection: 'row',
    gap: space.sm,
    paddingVertical: space.xs,
    paddingLeft: space.lg,
    paddingRight: space.sm,
  },
  stageHome: { paddingLeft: 0, paddingRight: 0 },
  stageBeside: { paddingRight: CHAT_SIDE },
  action: { padding: space.lg },
  work: { gap: space.sm, paddingVertical: space.sm },
  pauses: { alignItems: 'flex-start', paddingHorizontal: space.lg },
  // 타임라인 위로 올라와 미리보기 크기를 바꾸지 않는다
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
