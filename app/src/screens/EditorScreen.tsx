import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, StyleSheet, View } from 'react-native';
import { requestRecordingPermissionsAsync, setAudioModeAsync } from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { FrameDrawer, VideoComposition } from '@azzapp/react-native-skia-video';

import AutoCaptionSheet from '../components/editor/AutoCaptionSheet';
import ExportSheet from '../components/editor/ExportSheet';
import GuideSheet from '../components/editor/GuideSheet';
import Preview, { type ReelPlayerController } from '../components/editor/Preview';
import Timeline, { type TimelineHandle } from '../components/editor/Timeline';
import PlaybackBar from '../components/editor/PlaybackBar';
import Panel, { type Edit, type PanelKey } from '../components/editor/Panel';
import RecordPanel from '../components/editor/RecordPanel';
import SilencePanel from '../components/editor/SilencePanel';
import SoundSheet from '../components/editor/SoundSheet';
import StickerSheet from '../components/editor/StickerSheet';
import ToolBar, { type ToolKey } from '../components/editor/ToolBar';
import TextSheet from '../components/editor/TextSheet';
import TopBar from '../components/editor/TopBar';
import ImportOverlay from '../components/ImportOverlay';
import { useToast } from '../components/Toast';
import { dealOf } from '../data/example';
import { placeLines, type Line } from '../editor/autoCaption';
import { captionCenter, captionFrame } from '../editor/caption';
import { buildReelScene, createReelDrawer } from '../editor/drawReel';
import { hitBox, type Box, type Point } from '../editor/geometry';
import { applyEdit, createHistory, redo, undo, type History } from '../editor/history';
import type { Effect } from '../editor/effects';
import { freezeFrame, pickPhoto } from '../editor/importMedia';
import { importEffect, importRecording, pickMusic } from '../editor/importSound';
import {
  addOverlay,
  anchorRange,
  deleteOverlay,
  duplicateOverlay,
  editContent,
  moveAnchor,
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
  mergeClip,
  moveClip,
  RATIO_SIZE,
  replaceClip,
  sceneAt,
  sourceTime,
  splitClip,
  spotTime,
  timeForSelection,
  toggleMute,
  totalDuration,
  trimCaption,
  trimClip,
  updateClip,
  type Clip,
  type Edge,
  type Project,
  type Range,
  type Selection,
} from '../editor/project';
import { keepSpans, savedBy, type Span } from '../editor/silence';
import {
  addSound,
  canSplitSound,
  deleteSound,
  duplicateSound,
  moveSound,
  soundRange,
  splitSound,
  trimSound,
  type SoundKind,
  type Source,
} from '../editor/sounds';
import { reelFile, saveReel } from '../editor/store';
import { useCaptionFont } from '../editor/useCaptionFont';
import { useReelExport } from '../editor/useReelExport';
import { useReelImages } from '../editor/useReelImages';
import { useVideoImport } from '../editor/useVideoImport';
import { colors } from '../theme';
import { buildComposition, toFilePath } from '../video/composition';

// 플레이어가 1ms 아래를 버려도 블록의 시작 경계를 넘도록 더하는 시간
const SEEK_MARGIN = 0.002;

const NO_DRAW: FrameDrawer = () => {
  'worklet';
};

const toComposition = (project: Project) =>
  buildComposition(project, (file) => toFilePath(reelFile(project.id, file).uri));

const startOf = (project: Project, clipId: string) => clipRanges(project).find((r) => r.id === clipId)?.start ?? 0;

// 손가락을 떼기 전의 릴스. trim은 손잡이로 자르기, move는 미리보기에서 옮기기, value는 값 막대
type Draft = { kind: 'trim' | 'move' | 'value'; base: Project; next: Project };
// id가 없으면 새로 쓰는 글이다
type Writing = { kind: 'caption' | 'text'; id: string | null; text: string };
type Target = NonNullable<Selection>;

type Props = {
  initial: Project;
  // 완성본을 만들었을 때 부른다
  onExported: () => void;
  onBack: () => void;
};

export default function EditorScreen({ initial, onExported, onBack }: Props) {
  const [history, setHistory] = useState<History<Project>>(() => createHistory(initial));
  const [selection, setSelection] = useState<Selection>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [writing, setWriting] = useState<Writing | null>(null);
  const [panel, setPanel] = useState<PanelKey | null>(null);
  const [stickerOpen, setStickerOpen] = useState(false);
  const [soundSheet, setSoundSheet] = useState<'music' | 'effect' | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [silenceOpen, setSilenceOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [readingSound, setReadingSound] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [readyFor, setReadyFor] = useState<VideoComposition | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [playerFailed, setPlayerFailed] = useState(false);

  const timeRef = useRef(0);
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
  const deal = dealOf(project.dealId);
  const { fontMgr, failed: fontFailed } = useCaptionFont(attempt);
  const exporter = useReelExport();
  const { progress: importing, pick } = useVideoImport();
  const thumbUri = useCallback((name: string) => reelFile(initial.id, name).uri, [initial.id]);

  // 클립을 자르는 동안에는 미리보기에 잘리는 장면의 그림을 덮어서 영상은 그대로 둔다
  const trimmingClip = draft?.kind === 'trim' && selection?.type === 'clip';
  const shown = draft?.next ?? project;
  const drawn = trimmingClip ? project : shown;
  const { images, ready: imagesReady } = useReelImages(project);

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

  useEffect(() => {
    if (history.present !== initial) saveReel(history.present);
  }, [history.present, initial]);

  const seekPlayer = useCallback((t: number) => {
    const current = live.current.composition;
    if (current && readyForRef.current === current) playerRef.current?.seekTo(t + SEEK_MARGIN);
  }, []);

  const moveTo = useCallback(
    (t: number) => {
      timeRef.current = t;
      setTime(t);
      timelineRef.current?.jumpTo(t);
      seekPlayer(t);
    },
    [seekPlayer],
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
    setTime(timeRef.current);
  }, []);

  const finishPlayback = useCallback(() => {
    playerRef.current?.pause();
    playingRef.current = false;
    setPlaying(false);
    timeRef.current = live.current.total;
    setTime(live.current.total);
  }, []);

  // 재생 중 타임라인과 시각 표시를 플레이어 시각에 맞춘다
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let shownSecond = Math.floor(timeRef.current);
    const tick = () => {
      const player = playerRef.current;
      if (player && playingRef.current) {
        const t = clampTime(player.currentTime, live.current.total);
        timeRef.current = t;
        timelineRef.current?.scrollToTime(t);
        if (Math.floor(t) !== shownSecond) {
          shownSecond = Math.floor(t);
          setTime(t);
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
  }, [playing, finishPlayback]);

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
      setTime(0);
      player.seekTo(0);
    }
    playingRef.current = true;
    setPlaying(true);
    player.play();
  };

  const onScrub = (t: number, final: boolean) => {
    timeRef.current = t;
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
    setSilenceOpen(false);
  };

  const select = (next: Target, block: Range) => {
    pausePreview();
    choose(next);
    const t = timeForSelection(block, timeRef.current);
    if (t !== timeRef.current) moveTo(t);
  };

  // 길이나 순서가 바뀌어도 보던 장면에 머문다
  const commitInPlace = (next: Project) => {
    const spot = spotAt(project, timeRef.current);
    commit(next);
    if (compositionKey(next) !== compositionKey(project)) moveTo(clampTime(spotTime(next, spot), totalDuration(next)));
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
    const target = selection && selection.type !== 'clip' && placeOf(selection) ? selection : (touched ?? selection);
    const grip = target && placeOf(target);
    if (!target || !grip) return null;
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
    const done = endDraft();
    if (done) commit(done.next);
  };
  const tap = (point: Point) => {
    const target = targetAt(point);
    if (!target) return choose(null);
    pausePreview();
    choose(target);
  };

  const add = (content: Content) => {
    const added = addOverlay(project, timeRef.current, content);
    commit(added.project);
    choose({ type: 'overlay', id: added.id });
    moveTo(timeForSelection(anchorRange(added.project, added.project.overlays.at(-1)!), timeRef.current));
  };
  const addPhoto = async () => {
    const photo = await pickPhoto(project.id).catch(() => undefined);
    if (photo) add({ kind: 'photo', ...photo });
    if (photo === undefined) Alert.alert('사진을 열 수 없어요', '다른 사진을 골라 주세요.');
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
      Alert.alert('이 장면을 멈출 수 없어요', '재생선을 조금 옮기고 다시 눌러 주세요.');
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
      const source = await pickMusic(project.id, from, () => setReadingSound(true));
      if (source) placeSound('music', source, timeRef.current);
    } catch {
      Alert.alert(
        '소리를 가져올 수 없어요',
        from === 'file' ? '다른 음악 파일을 골라 주세요.' : '소리가 있는 영상을 골라 주세요.',
      );
    } finally {
      setReadingSound(false);
    }
  };
  const addEffect = async (effect: Effect) => {
    setSoundSheet(null);
    placeSound('effect', await importEffect(project.id, effect), timeRef.current);
  };

  const openRecord = async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) {
      Alert.alert('마이크를 쓸 수 없어요', '휴대폰 설정에서 마이크 권한을 허용해 주세요.', [
        { text: '닫기' },
        { text: '설정 열기', onPress: () => Linking.openSettings() },
      ]);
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
    setReadingSound(true);
    try {
      if (uri === null) throw new Error('No recording');
      placeSound('voice', await importRecording(project.id, uri), recordFrom.current);
    } catch {
      Alert.alert('녹음하지 못했어요', '다른 앱이 마이크를 쓰고 있는지 확인하고 다시 눌러 주세요.');
    } finally {
      setReadingSound(false);
    }
  };

  const captionLines = (lines: Line[]) => {
    const next = placeLines(projectRef.current, lines);
    setAutoOpen(false);
    commit(next);
    choose(null);
    toast(`자막 ${next.captions.length}개를 넣었어요`);
  };

  const openSilence = () => {
    const { id } = project.clips[clipIndexAt(project, timeRef.current)];
    if (selection?.type !== 'clip') choose({ type: 'clip', id });
    setSilenceOpen(true);
  };
  const cutSilence = (clip: Clip, kept: Span[]) => {
    const next = keepSpans(project, clip.id, kept);
    commit(next);
    choose(null);
    moveTo(startOf(next, clip.id));
    toast(`쉬는 곳 ${savedBy(clip, kept).count}군데를 지웠어요`);
  };

  const openPanel = (key: PanelKey) => {
    pausePreview();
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

  // 재생선이 자막 위에 있으면 그 자막을 고친다
  const writeCaption = () => {
    pausePreview();
    const caption = captionAt(project, timeRef.current);
    if (caption) choose({ type: 'caption', id: caption.id });
    setWriting({ kind: 'caption', id: caption?.id ?? null, text: caption?.text ?? '' });
  };

  const finishWriting = (text: string) => {
    if (!writing) return;
    setWriting(null);
    if (writing.kind === 'text') {
      const trimmed = text.trim();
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
      if (text.trim() !== '') Alert.alert('여기에는 자막을 넣을 자리가 없어요', '옆 자막을 줄이고 다시 넣어 주세요.');
      return;
    }
    commit(added.project);
    choose({ type: 'caption', id: added.id });
    // 클립 끝에서 넣으면 자막이 재생선보다 앞에서 시작할 수 있다
    const range = captionRanges(added.project).find((r) => r.id === added.id)!;
    if (timeRef.current >= range.end) moveTo(range.start);
  };

  const onTool = (tool: ToolKey) => {
    if (tool === 'addMedia') return void addScenes();
    if (tool === 'addCaption') return writeCaption();
    pausePreview();
    if (tool === 'autoCaption') return setAutoOpen(true);
    if (tool === 'silence') return openSilence();
    if (tool === 'addText') return setWriting({ kind: 'text', id: null, text: '' });
    if (tool === 'addSticker') return setStickerOpen(true);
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
      commit(splitClip(project, timeRef.current));
      choose(null);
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
        Alert.alert(
          '이어지는 클립이 없어요',
          '한 영상을 나눈 클립끼리 붙어 있을 때 합칠 수 있어요. 사이를 잘랐으면 손잡이로 다시 늘리고, 순서를 바꿨으면 제자리로 옮겨 주세요.',
        );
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
        setWriting({ kind: 'caption', id, text: project.captions.find((c) => c.id === id)!.text });
      }
      if (tool === 'delete') {
        commit(deleteCaption(project, id));
        choose(null);
      }
      return;
    }
    if (selection.type === 'overlay') {
      const { content } = project.overlays.find((o) => o.id === id)!;
      if (tool === 'text' && content.kind === 'text') setWriting({ kind: 'text', id, text: content.text });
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
    if (tool === 'mute') commit(toggleMute(project, id));
    if (tool === 'forward' || tool === 'backward') {
      const next = moveClip(project, id, tool === 'forward' ? -1 : 1);
      commit(next);
      moveTo(startOf(next, id));
    }
    if (tool === 'delete') {
      const index = project.clips.findIndex((c) => c.id === id);
      const next = deleteClip(project, id);
      commit(next);
      choose(null);
      moveTo(clipRanges(next)[Math.min(index, next.clips.length - 1)].start);
    }
  };

  const step = (change: (h: History<Project>) => History<Project>) => {
    pausePreview();
    const next = change(history);
    setHistory(next);
    choose(null);
    moveTo(clampTime(timeRef.current, totalDuration(next.present)));
  };

  const startExport = () => {
    if (!fontMgr) return;
    pausePreview();
    choose(null);
    setExportOpen(true);
    exporter.run({ project, composition: toComposition(project), assets: { fontMgr, images } });
  };

  const exported = exporter.state.status === 'done';
  useEffect(() => {
    if (exported) onExported();
    // 완성본이 생긴 순간에만 부른다
  }, [exported]);

  const exportBusy = exporter.state.status === 'idle' || exporter.state.status === 'exporting';
  const leave = () => {
    pausePreview();
    onBack();
  };
  const closeOnBack = () => {
    if (importing || readingSound) return;
    if (guideOpen) setGuideOpen(false);
    else if (exportOpen) {
      if (!exportBusy) setExportOpen(false);
    } else if (renaming) setRenaming(false);
    else if (writing) setWriting(null);
    else if (stickerOpen) setStickerOpen(false);
    else if (soundSheet) setSoundSheet(null);
    else if (autoOpen) setAutoOpen(false);
    else if (silenceOpen) setSilenceOpen(false);
    else if (recordOpen) {
      // 녹음 중이면 멈추고 넣는다
      if (playing) pausePreview();
      else closeRecord();
    }
    else if (panel) setPanel(null);
    else if (selection) choose(null);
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

  // 고른 클립이 없으면 재생선이 놓인 클립
  const soundClip =
    project.clips.find((c) => selection?.type === 'clip' && c.id === selection.id) ??
    project.clips[clipIndexAt(project, time)];
  const soundMedia = project.media.find((m) => m.id === soundClip.mediaId)!;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <TopBar
        name={project.name}
        deal={deal && deal.due}
        canExport={fontMgr !== null && imagesReady && !failed}
        onBack={leave}
        onDeal={() => {
          pausePreview();
          setGuideOpen(true);
        }}
        onRename={() => {
          pausePreview();
          setRenaming(true);
        }}
        onExport={startExport}
      />
      <Preview
        playerKey={String(attempt)}
        composition={failed ? null : composition}
        drawFrame={drawFrame}
        canvas={canvas}
        scene={thumbUri(sceneAt(shown, sceneTime))}
        coverScene={trimmingClip && draft.next !== draft.base}
        failed={failed}
        playerRef={playerRef}
        redrawRef={redrawRef}
        onRetry={() => {
          setPlayerFailed(false);
          setAttempt((n) => n + 1);
        }}
        selected={frame}
        centered={centered}
        onTap={tap}
        onGrab={grab}
        onMove={move}
        onDrop={drop}
        onReady={onPlayerReady}
        onError={onPlayerError}
        onComplete={finishPlayback}
      />
      <PlaybackBar
        time={time}
        total={totalDuration(shown)}
        playing={playing}
        canPlay={ready && !failed}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onToggle={togglePlay}
        onUndo={() => step(undo)}
        onRedo={() => step(redo)}
      />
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
        onAddVideo={() => {
          // 끝에 있는 버튼이라 마지막 클립 뒤에 넣는다
          pausePreview();
          moveTo(total);
          addScenes();
        }}
        onAddCaption={writeCaption}
      />
      <ToolBar
        project={project}
        selection={selection}
        can={{
          split: canSplit(project, time),
          splitSound: selection?.type === 'sound' && canSplitSound(project, selection.id, time),
          cutStart: canCut(project, time, 'start'),
          cutEnd: canCut(project, time, 'end'),
          silence: soundMedia.kind === 'video',
        }}
        onCaption={captionAt(project, time) !== undefined}
        onTool={onTool}
        onPanel={openPanel}
        onDone={() => choose(null)}
      />
      {panel && (
        <View style={styles.panel}>
          <Panel
            key={`${panel}:${selection?.id}`}
            panel={panel}
            project={shown}
            selection={selection}
            scene={thumbUri(sceneAt(project, sceneTime))}
            thumbUri={thumbUri}
            edit={edit}
            onSelectClip={(id) => {
              setSelection({ type: 'clip', id });
              moveTo(startOf(project, id));
            }}
            onClose={() => setPanel(null)}
          />
        </View>
      )}

      {silenceOpen && (
        <View style={styles.panel}>
          <SilencePanel
            clip={soundClip}
            path={toFilePath(reelFile(project.id, soundMedia.file).uri)}
            onCut={(kept) => cutSilence(soundClip, kept)}
            onClose={() => setSilenceOpen(false)}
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
          key={writing.id ?? 'new'}
          title={writing.kind === 'text' ? '텍스트' : '자막 문구'}
          placeholder={writing.kind === 'text' ? '화면에 놓을 글을 입력해요' : '자막 문구를 입력해요'}
          multiline
          initialText={writing.text}
          onDone={finishWriting}
          onClose={() => setWriting(null)}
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
      {soundSheet && (
        <SoundSheet
          kind={soundSheet}
          onPickMusic={addMusic}
          onPickEffect={addEffect}
          onClose={() => setSoundSheet(null)}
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
      {guideOpen && deal?.reelGuide && (
        <GuideSheet deal={deal} guide={deal.reelGuide} project={project} onClose={() => setGuideOpen(false)} />
      )}
      {exportOpen && (
        <ExportSheet
          state={exporter.state}
          saveState={exporter.saveState}
          coverState={exporter.coverState}
          cover={exporter.cover ?? thumbUri(sceneAt(project, coverTime(project)))}
          aspect={canvas.width / canvas.height}
          canSaveCover={exporter.cover !== null}
          note={deal && '게시할 때 캡션 첫 줄에\n#광고를 적어 주세요'}
          onSave={exporter.save}
          onSaveCover={exporter.saveCover}
          onShare={exporter.share}
          onRetry={exporter.retry}
          onClose={() => setExportOpen(false)}
        />
      )}
      {importing && <ImportOverlay {...importing} />}
      {readingSound && <ImportOverlay current={0} total={0} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  // 타임라인 위로 올라와 미리보기 크기를 바꾸지 않는다
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
