import { useCallback, useReducer, useRef, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import { Asset as MediaAsset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { exportVideoComposition, type VideoComposition } from '@azzapp/react-native-skia-video';

import MediaTools from '../../modules/media-tools';
import { exportOptions, exportReducer, toFilePath, type ExportState } from '../video/composition';
import { buildReelScene, createReelDrawer, type ReelAssets } from './drawReel';
import { coverTime, FRAME_SECONDS, totalDuration, type Project } from './project';

type ExportInput = { project: Project; composition: VideoComposition; assets: ReelAssets };
export type SaveState = 'idle' | 'saving' | 'saved' | 'denied' | 'failed';

// 미리보기 디코더가 풀릴 때까지 기다리는 시간
const DECODER_RELEASE_MS = 150;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
const removeFile = (path: string | null) => {
  const file = path === null ? null : new File('file://' + path);
  if (file?.exists) file.delete();
};
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useReelExport() {
  const [state, dispatch] = useReducer(exportReducer, { status: 'idle' } as ExportState);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [coverState, setCoverState] = useState<SaveState>('idle');
  // 완성한 영상에서 뽑은 커버
  const [cover, setCover] = useState<string | null>(null);
  const lastInput = useRef<ExportInput | null>(null);
  const lastPath = useRef<string | null>(null);
  const coverPath = useRef<string | null>(null);

  const run = useCallback(async (input: ExportInput) => {
    lastInput.current = input;
    dispatch({ type: 'start' });
    setSaveState('idle');
    setCoverState('idle');
    setCover(null);
    // 앞에서 내보낸 파일은 갤러리에 저장했거나 필요 없는 파일이다
    removeFile(lastPath.current);
    removeFile(coverPath.current);
    lastPath.current = null;
    coverPath.current = null;
    try {
      await delay(DECODER_RELEASE_MS);
      const { project, composition, assets } = input;
      const outPath = toFilePath(new File(Paths.cache, `ikit-${Date.now()}.mp4`).uri);
      await exportVideoComposition({
        videoComposition: composition,
        drawFrame: createReelDrawer(buildReelScene(project, assets)),
        onProgress: ({ framesCompleted, nbFrames }) =>
          dispatch({ type: 'progress', completed: framesCompleted, total: nbFrames }),
        ...exportOptions(project.ratio),
        outPath,
      });
      lastPath.current = outPath;
      dispatch({ type: 'done', path: outPath });
      const still = outPath.replace('.mp4', '.jpg');
      const at = Math.min(coverTime(project), totalDuration(project) - 2 * FRAME_SECONDS);
      await MediaTools.saveFrame(outPath, at, still).then(
        () => {
          coverPath.current = still;
          setCover('file://' + still);
        },
        () => {},
      );
    } catch (e) {
      console.warn('내보내기 실패', errorMessage(e));
      dispatch({ type: 'fail', message: errorMessage(e) });
    }
  }, []);

  const retry = useCallback(() => {
    if (lastInput.current) run(lastInput.current);
  }, [run]);

  const saveToGallery = async (target: typeof lastPath, setState: (next: SaveState) => void) => {
    const path = target.current;
    if (!path) return;
    const finish = (next: SaveState) => {
      if (target.current === path) setState(next);
    };
    setState('saving');
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) return finish('denied');
      await MediaAsset.create('file://' + path);
      finish('saved');
    } catch {
      finish('failed');
    }
  };
  const save = () => saveToGallery(lastPath, setSaveState);
  const saveCover = () => saveToGallery(coverPath, setCoverState);

  const share = useCallback(async () => {
    if (lastPath.current) await shareAsync('file://' + lastPath.current, { mimeType: 'video/mp4' });
  }, []);

  return { state, saveState, cover, coverState, run, retry, save, saveCover, share };
}
