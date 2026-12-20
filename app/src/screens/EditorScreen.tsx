import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { FrameDrawer, VideoComposition } from '@azzapp/react-native-skia-video';

import ExportSheet from '../components/editor/ExportSheet';
import GuideSheet from '../components/editor/GuideSheet';
import PlaybackBar from '../components/editor/PlaybackBar';
import Preview, { type ReelPlayerController } from '../components/editor/Preview';
import Timeline, { type TimelineHandle } from '../components/editor/Timeline';
import ToolBar, { type ToolKey } from '../components/editor/ToolBar';
import TextSheet from '../components/editor/TextSheet';
import TopBar from '../components/editor/TopBar';
import ImportOverlay from '../components/ImportOverlay';
import { dealOf } from '../data/example';
import { buildReelTexts, createReelDrawer } from '../editor/drawReel';
import { applyEdit, createHistory, redo, undo, type History } from '../editor/history';
import {
  addCaption,
  addMedia,
  applyLookToAll,
  canCut,
  canSplit,
  captionAt,
  captionRanges,
  clampTime,
  clipIndexAt,
  clipRanges,
  clipsKey,
  cutClip,
  deleteCaption,
  deleteClip,
  editCaption,
  FRAME_SECONDS,
  mergeClip,
  moveClip,
  sceneAt,
  splitClip,
  timeForSelection,
  toggleMute,
  totalDuration,
  trimCaption,
  trimClip,
  type CaptionLook,
  type Edge,
  type Project,
  type Range,
  type Selection,
} from '../editor/project';
import { reelFile, saveReel } from '../editor/store';
import { useCaptionFont } from '../editor/useCaptionFont';
import { useReelExport } from '../editor/useReelExport';
import { useVideoImport } from '../editor/useVideoImport';
import { colors } from '../theme';
import { buildComposition, toFilePath } from '../video/composition';

// 플레이어가 1ms 아래를 버려도 블록의 시작 경계를 넘도록 더하는 시간
const SEEK_MARGIN = 0.002;

const NO_DRAW: FrameDrawer = () => {
  'worklet';
};

const toComposition = (project: Project) =>
  buildComposition(
    project.clips.map((clip) => ({
      ...clip,
      path: toFilePath(reelFile(project.id, project.media.find((m) => m.id === clip.mediaId)!.file).uri),
    })),
  );

const startOf = (project: Project, clipId: string) => clipRanges(project).find((r) => r.id === clipId)?.start ?? 0;

type Trim = { base: Project; draft: Project };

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
  const [trim, setTrim] = useState<Trim | null>(null);
  // 새 자막은 id가 null이다
  const [writing, setWriting] = useState<{ id: string | null; text: string } | null>(null);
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
  const trimRef = useRef<Trim | null>(null);

  const project = history.present;
  const total = totalDuration(project);
  const deal = dealOf(project.dealId);
  const { fontMgr, failed: fontFailed } = useCaptionFont(attempt);
  const exporter = useReelExport();
  const { progress: importing, pick } = useVideoImport();
  const thumbUri = useCallback((name: string) => reelFile(initial.id, name).uri, [initial.id]);

  // 클립이 그대로면 composition 객체도 그대로 두어 자막만 고칠 때 플레이어를 다시 만들지 않는다
  const key = clipsKey(project);
  const projectRef = useRef(project);
  projectRef.current = project;
  const composition = useMemo(() => (exportOpen ? null : toComposition(projectRef.current)), [key, exportOpen]);

  const drawFrame = useMemo(
    () => (fontMgr ? createReelDrawer(buildReelTexts(project, fontMgr)) : NO_DRAW),
    [project, fontMgr],
  );

  const live = useRef({ composition, total });
  live.current = { composition, total };
  const ready = composition !== null && readyFor === composition;
  const failed = playerFailed || fontFailed;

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

  const select = (next: NonNullable<Selection>, block: Range) => {
    pausePreview();
    setSelection(next);
    const t = timeForSelection(block, timeRef.current);
    if (t !== timeRef.current) moveTo(t);
  };

  const beginTrim = () => {
    pausePreview();
    trimRef.current = { base: project, draft: project };
    setTrim(trimRef.current);
  };
  const trimBy = (edge: Edge, seconds: number) => {
    const current = trimRef.current;
    if (!current || selection === null) return;
    const change = selection.type === 'clip' ? trimClip : trimCaption;
    trimRef.current = { base: current.base, draft: change(current.base, selection.id, edge, seconds) };
    setTrim(trimRef.current);
  };
  const endTrim = () => {
    const current = trimRef.current;
    trimRef.current = null;
    setTrim(null);
    if (!current || current.draft === current.base) return;
    commit(current.draft);
    if (selection?.type !== 'clip') return;
    const range = clipRanges(current.draft).find((r) => r.id === selection.id)!;
    const before = current.base.clips.find((c) => c.id === selection.id)!;
    const after = current.draft.clips.find((c) => c.id === selection.id)!;
    moveTo(after.start !== before.start ? range.start : Math.max(range.start, range.end - FRAME_SECONDS));
  };

  const addVideos = async () => {
    pausePreview();
    const media = await pick(project.id);
    if (!media || media.length === 0) return;
    const added = addMedia(project, media, timeRef.current);
    commit(added.project);
    setSelection(null);
    moveTo(startOf(added.project, added.firstId));
  };

  // 재생선이 자막 위에 있으면 그 자막을 고친다
  const writeCaption = () => {
    pausePreview();
    const caption = captionAt(project, timeRef.current);
    if (caption) setSelection({ type: 'caption', id: caption.id });
    setWriting(caption ? { id: caption.id, text: caption.text } : { id: null, text: '' });
  };

  const finishWriting = (text: string) => {
    if (!writing) return;
    setWriting(null);
    if (writing.id !== null) {
      commit(editCaption(project, writing.id, { text }));
      if (text.trim() === '') setSelection(null);
      return;
    }
    const added = addCaption(project, timeRef.current, text);
    if (added.id === null) {
      if (text.trim() !== '') Alert.alert('여기에는 자막을 넣을 자리가 없어요', '옆 자막을 줄이고 다시 넣어 주세요.');
      return;
    }
    commit(added.project);
    setSelection({ type: 'caption', id: added.id });
    // 클립 끝에서 넣으면 자막이 재생선보다 앞에서 시작할 수 있다
    const range = captionRanges(added.project).find((r) => r.id === added.id)!;
    if (timeRef.current >= range.end) moveTo(range.start);
  };

  const onTool = (tool: ToolKey) => {
    if (tool === 'addVideo') return void addVideos();
    if (tool === 'addCaption') return writeCaption();
    pausePreview();
    if (tool === 'split') {
      commit(splitClip(project, timeRef.current));
      setSelection(null);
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
      setSelection({ type: 'clip', id: merged.id });
      return;
    }
    if (selection === null) return;
    const { id } = selection;
    if (selection.type === 'caption') {
      if (tool === 'text') setWriting({ id, text: project.captions.find((c) => c.id === id)!.text });
      if (tool === 'applyAll') commit(applyLookToAll(project, id));
      if (tool === 'delete') {
        commit(deleteCaption(project, id));
        setSelection(null);
      }
      return;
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
      setSelection(null);
      moveTo(clipRanges(next)[Math.min(index, next.clips.length - 1)].start);
    }
  };

  const onLook = (patch: Partial<CaptionLook>) => {
    if (selection?.type !== 'caption') return;
    pausePreview();
    commit(editCaption(project, selection.id, patch));
  };

  const step = (change: (h: History<Project>) => History<Project>) => {
    pausePreview();
    const next = change(history);
    setHistory(next);
    setSelection(null);
    moveTo(clampTime(timeRef.current, totalDuration(next.present)));
  };

  const startExport = () => {
    if (!fontMgr) return;
    pausePreview();
    setSelection(null);
    setExportOpen(true);
    exporter.run({ project, composition: toComposition(project), fontMgr });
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
    if (importing) return;
    if (guideOpen) setGuideOpen(false);
    else if (exportOpen) {
      if (!exportBusy) setExportOpen(false);
    } else if (renaming) setRenaming(false);
    else if (writing) setWriting(null);
    else if (selection) setSelection(null);
    else leave();
  };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closeOnBack();
      return true;
    });
    return () => subscription.remove();
  });

  // 클립을 자르는 동안에는 잘리는 자리의 장면을 보인다
  const shown = trim?.draft ?? project;
  let sceneTime = Math.min(time, total - FRAME_SECONDS);
  let leadSeconds = 0;
  if (trim && selection?.type === 'clip') {
    const before = trim.base.clips.find((c) => c.id === selection.id)!;
    const after = trim.draft.clips.find((c) => c.id === selection.id)!;
    const range = clipRanges(trim.draft).find((r) => r.id === selection.id)!;
    leadSeconds = after.start - before.start;
    if (leadSeconds !== 0) sceneTime = range.start;
    else if (after.end !== before.end) sceneTime = range.end - FRAME_SECONDS;
  }
  const selectionKey = selection ? `${selection.type}:${selection.id}` : 'none';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <TopBar
        name={project.name}
        deal={deal && deal.due}
        canExport={fontMgr !== null && !failed}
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
        scene={thumbUri(sceneAt(shown, sceneTime))}
        coverScene={trim !== null && trim.draft !== trim.base && selection?.type === 'clip'}
        failed={failed}
        playerRef={playerRef}
        redrawRef={redrawRef}
        onRetry={() => {
          setPlayerFailed(false);
          setAttempt((n) => n + 1);
        }}
        onPress={() => setSelection(null)}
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
        onClear={() => setSelection(null)}
        onScrubStart={pausePreview}
        onScrub={onScrub}
        onTrimStart={beginTrim}
        onTrim={trimBy}
        onTrimEnd={endTrim}
        onAddVideo={() => {
          // 끝에 있는 버튼이라 마지막 클립 뒤에 넣는다
          pausePreview();
          moveTo(total);
          addVideos();
        }}
        onAddCaption={writeCaption}
      />
      <ToolBar
        key={selectionKey}
        project={project}
        selection={selection}
        can={{
          split: canSplit(project, time),
          cutStart: canCut(project, time, 'start'),
          cutEnd: canCut(project, time, 'end'),
        }}
        onCaption={captionAt(project, time) !== undefined}
        onTool={onTool}
        onLook={onLook}
      />

      {writing && (
        <TextSheet
          key={writing.id ?? 'new'}
          title="자막 문구"
          placeholder="자막 문구를 입력해요"
          multiline
          initialText={writing.text}
          onDone={finishWriting}
          onClose={() => setWriting(null)}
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
          cover={thumbUri(sceneAt(project, 0))}
          note={deal && '게시할 때 캡션 첫 줄에\n#광고를 적어 주세요'}
          onSave={exporter.save}
          onShare={exporter.share}
          onRetry={exporter.retry}
          onClose={() => setExportOpen(false)}
        />
      )}
      {importing && <ImportOverlay {...importing} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
});
