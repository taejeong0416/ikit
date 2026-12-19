import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { FrameDrawer, VideoComposition } from '@azzapp/react-native-skia-video';

import CaptionSheet from '../components/editor/CaptionSheet';
import CheckMenu from '../components/editor/CheckMenu';
import ExportSheet from '../components/editor/ExportSheet';
import PlaybackBar from '../components/editor/PlaybackBar';
import Preview, { type ReelPlayerController } from '../components/editor/Preview';
import Timeline, { type TimelineHandle } from '../components/editor/Timeline';
import ToolBar from '../components/editor/ToolBar';
import TopBar from '../components/editor/TopBar';
import { buildReelTexts, createReelDrawer } from '../editor/drawReel';
import { applyEdit, createHistory, redo, undo, type History } from '../editor/history';
import {
  clampTime,
  clipFile,
  clipIndexAtTime,
  clipRanges,
  createSampleProject,
  createTestProject,
  deleteClip,
  loadView,
  moveClip,
  setCaption,
  timeAfterDelete,
  timeAfterMove,
  timeForSelection,
  totalDuration,
  type CaptionPosition,
  type CaptionStyle,
  type LoadStatus,
  type Project,
  type Selection,
  type ToolKey,
} from '../editor/project';
import { sampleClips } from '../editor/sampleClips';
import { useReelAssets, type ReloadFail } from '../editor/useReelAssets';
import { useReelExport } from '../editor/useReelExport';
import { colors } from '../theme';
import { buildComposition } from '../video/composition';

const FRAME_SECONDS = 1 / 30;
const THUMBS_PER_CLIP = 5;

const NO_DRAW: FrameDrawer = () => {
  'worklet';
};

type Props = {
  onOpenLineBreak: () => void;
  visible?: boolean;
};

export default function EditorScreen({ onOpenLineBreak, visible = true }: Props) {
  const [base, setBase] = useState(createSampleProject);
  const [history, setHistory] = useState<History<Project>>(() => createHistory(base));
  const [selection, setSelection] = useState<Selection>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [captionEditId, setCaptionEditId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [readyFor, setReadyFor] = useState<VideoComposition | null>(null);
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const timeRef = useRef(0);
  const playingRef = useRef(false);
  const lastSeek = useRef(0);
  const readyForRef = useRef<VideoComposition | null>(null);
  const playerFailPending = useRef(false);
  const nextFail = useRef<ReloadFail>('asset');
  const playerRef = useRef<ReelPlayerController | null>(null);
  const redrawRef = useRef<(() => void) | null>(null);
  const timelineRef = useRef<TimelineHandle>(null);

  const project = history.present;
  const total = totalDuration(project);
  const files = useMemo(() => base.clips.map(clipFile), [base]);
  const assets = useReelAssets(base.id, files);
  const { reload: reloadAssets, fail: failAssets } = assets;
  const exporter = useReelExport();

  // 클립 구성(순서)이 같으면 composition 객체를 그대로 두어 자막만 고칠 때 플레이어를 다시 만들지 않는다
  const order = project.clips.map((clip) => clip.id).join('|');
  const composition = useMemo(() => {
    const paths = assets.paths;
    if (!paths || exportOpen) return null;
    return buildComposition(
      order.split('|').map((id) => {
        const clip = base.clips.find((c) => c.id === id)!;
        return { id, path: paths[clipFile(clip)], duration: clip.duration };
      }),
    );
  }, [assets.paths, exportOpen, order, base]);

  const drawFrame = useMemo(
    () => (assets.fontMgr ? createReelDrawer(buildReelTexts(project, assets.fontMgr)) : NO_DRAW),
    [project, assets.fontMgr],
  );

  const live = useRef({ loadKey: '', composition: null as VideoComposition | null, total: 0 });
  live.current = { loadKey: assets.loadKey, composition, total };

  const ready = composition !== null && readyFor === composition;
  const status: LoadStatus =
    assets.status === 'failed'
      ? 'failed'
      : assets.status === 'loading' || settledKey !== assets.loadKey
        ? 'loading'
        : 'ready';
  const view = loadView(status);

  const seekPlayer = useCallback((t: number) => {
    const current = live.current.composition;
    if (current && readyForRef.current === current) playerRef.current?.seekTo(t);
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

  // 편집, 되돌리기, 프로젝트 바꾸기, 다시 불러오기, 점검 열기, 내보내기는 모두 이 함수를 먼저 부른다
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

  useEffect(() => {
    if (visible) redrawRef.current?.();
  }, [visible]);

  const onPlayerReady = useCallback(
    (ready: VideoComposition) => {
      if (live.current.composition !== ready) return;
      readyForRef.current = ready;
      setReadyFor(ready);
      setSettledKey(live.current.loadKey);
      if (playerFailPending.current) {
        playerFailPending.current = false;
        failAssets('일부러 낸 오류');
        return;
      }
      playerRef.current?.seekTo(timeRef.current);
    },
    [failAssets],
  );

  const onPlayerError = useCallback((message: string) => failAssets(message), [failAssets]);

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (playingRef.current) {
      pausePreview();
      return;
    }
    if (timeRef.current >= total - 0.01) {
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

  const select = (next: NonNullable<Selection>, block: { start: number; duration: number }) => {
    setSelection(next);
    const t = timeForSelection(block, timeRef.current, total);
    if (t !== timeRef.current) moveTo(t);
  };

  const selectAtPlayhead = (type: 'clip' | 'caption') => {
    const clip = project.clips[clipIndexAtTime(project, timeRef.current)];
    setSelection({ type, clipId: clip.id });
  };

  const moveSelected = (delta: -1 | 1) => {
    if (selection?.type !== 'clip') return;
    pausePreview();
    const next = moveClip(project, selection.clipId, delta);
    if (next === project) return;
    commit(next);
    moveTo(timeAfterMove(next, selection.clipId));
  };

  const deleteSelected = () => {
    if (selection?.type !== 'clip') return;
    pausePreview();
    const index = project.clips.findIndex((clip) => clip.id === selection.clipId);
    const next = deleteClip(project, selection.clipId);
    if (next === project) return;
    commit(next);
    moveTo(timeAfterDelete(next, index));
    setSelection(null);
  };

  const editCaption = (patch: { style?: CaptionStyle; position?: CaptionPosition; text?: string }) => {
    if (selection?.type !== 'caption') return;
    pausePreview();
    commit(setCaption(project, selection.clipId, patch));
  };

  const onTool = (key: ToolKey) => {
    switch (key) {
      case 'caption':
      case 'clip':
        selectAtPlayhead(key);
        break;
      case 'forward':
        moveSelected(-1);
        break;
      case 'backward':
        moveSelected(1);
        break;
      case 'delete':
        deleteSelected();
        break;
      case 'text':
        if (selection?.type === 'caption') {
          pausePreview();
          setCaptionEditId(selection.clipId);
        }
        break;
    }
  };

  const onCaptionDone = (text: string) => {
    const clipId = captionEditId;
    setCaptionEditId(null);
    if (!clipId) return;
    pausePreview();
    commit(setCaption(project, clipId, { text }));
  };

  const step = (change: (h: History<Project>) => History<Project>) => {
    pausePreview();
    const next = change(history);
    if (next === history) return;
    setHistory(next);
    moveTo(clampTime(timeRef.current, totalDuration(next.present)));
    setSelection(null);
  };

  const startExport = () => {
    if (!assets.paths || !assets.fontMgr) return;
    pausePreview();
    setMenuOpen(false);
    setExportOpen(true);
    exporter.run({ project, paths: assets.paths, fontMgr: assets.fontMgr });
  };

  const toggleProject = () => {
    pausePreview();
    const next = base.id === 'test' ? createSampleProject() : createTestProject();
    setBase(next);
    setHistory(createHistory(next));
    setSelection(null);
    playerFailPending.current = false;
    moveTo(0);
    setMenuOpen(false);
  };

  const showLoadFail = () => {
    pausePreview();
    setMenuOpen(false);
    const mode = nextFail.current;
    nextFail.current = mode === 'asset' ? 'player' : 'asset';
    playerFailPending.current = mode === 'player';
    reloadAssets({ fail: mode });
  };

  const retryLoad = () => {
    pausePreview();
    playerFailPending.current = false;
    reloadAssets();
  };

  const openLineBreak = () => {
    pausePreview();
    setMenuOpen(false);
    onOpenLineBreak();
  };

  const exportBusy = exporter.state.status === 'idle' || exporter.state.status === 'exporting';
  useEffect(() => {
    if (!menuOpen && captionEditId === null && !exportOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (exportOpen) {
        if (!exportBusy) setExportOpen(false);
      } else if (captionEditId !== null) {
        setCaptionEditId(null);
      } else {
        setMenuOpen(false);
      }
      return true;
    });
    return () => subscription.remove();
  }, [menuOpen, captionEditId, exportOpen, exportBusy]);

  const clipIndex = clipIndexAtTime(project, time);
  const sceneClip = project.clips[clipIndex];
  const sceneRange = clipRanges(project)[clipIndex];
  const thumbs = sampleClips[clipFile(sceneClip)].thumbs;
  const scene = thumbs[Math.min(Math.max(Math.floor(time - sceneRange.start), 0), THUMBS_PER_CLIP - 1)];

  const editingClip = project.clips.find((clip) => clip.id === captionEditId);
  const selectionKey = selection ? `${selection.type}:${'clipId' in selection ? selection.clipId : ''}` : 'none';

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <TopBar
        name={project.name}
        canExport={view.interactive}
        onMenu={() => setMenuOpen(true)}
        onExport={startExport}
      />
      <Preview
        playerKey={assets.loadKey}
        composition={composition}
        drawFrame={drawFrame}
        scene={scene}
        message={view.message}
        showRetry={view.retry}
        playerRef={playerRef}
        redrawRef={redrawRef}
        onRetry={retryLoad}
        onPress={() => setSelection(null)}
        onReady={onPlayerReady}
        onError={onPlayerError}
        onComplete={finishPlayback}
      />
      <PlaybackBar
        time={time}
        total={total}
        playing={playing}
        canPlay={view.interactive && ready}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onToggle={togglePlay}
        onUndo={() => step(undo)}
        onRedo={() => step(redo)}
      />
      <Timeline
        ref={timelineRef}
        project={project}
        time={time}
        playing={playing}
        selection={selection}
        onSelect={select}
        onClear={() => setSelection(null)}
        onScrubStart={pausePreview}
        onScrub={onScrub}
      />
      <ToolBar
        key={selectionKey}
        project={project}
        selection={selection}
        enabled={view.interactive}
        onTool={onTool}
        onStyle={(style) => editCaption({ style })}
        onPosition={(position) => editCaption({ position })}
      />

      {menuOpen && (
        <CheckMenu
          openTestLabel={base.id === 'test' ? '예시 영상 열기' : '시험 클립 열기'}
          onClose={() => setMenuOpen(false)}
          onLineBreak={openLineBreak}
          onToggleProject={toggleProject}
          onLoadFail={showLoadFail}
          onExportFail={() => {
            exporter.armFail();
            setMenuOpen(false);
          }}
        />
      )}
      {editingClip && (
        <CaptionSheet
          key={editingClip.id}
          initialText={editingClip.caption.text}
          onDone={onCaptionDone}
          onClose={() => setCaptionEditId(null)}
        />
      )}
      {exportOpen && (
        <ExportSheet
          state={exporter.state}
          saveText={exporter.saveText}
          canSave={exporter.canSave}
          onSave={exporter.save}
          onRetry={exporter.retry}
          onClose={() => setExportOpen(false)}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
});
