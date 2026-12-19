import { useCallback, useReducer, useRef, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import { Asset as MediaAsset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { exportVideoComposition, type VideoComposition } from '@azzapp/react-native-skia-video';
import type { SkTypefaceFontProvider } from 'react-native-skia';

import { exportOptions, exportReducer, toFilePath, type ExportState } from '../video/composition';
import { buildReelTexts, createReelDrawer } from './drawReel';
import type { Project } from './project';

type ExportInput = { project: Project; composition: VideoComposition; fontMgr: SkTypefaceFontProvider };
export type SaveState = 'idle' | 'saving' | 'saved' | 'denied' | 'failed';

// 미리보기 디코더가 풀릴 때까지 기다리는 시간
const DECODER_RELEASE_MS = 150;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useReelExport() {
  const [state, dispatch] = useReducer(exportReducer, { status: 'idle' } as ExportState);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const lastInput = useRef<ExportInput | null>(null);
  const lastPath = useRef<string | null>(null);

  const run = useCallback(async (input: ExportInput) => {
    lastInput.current = input;
    dispatch({ type: 'start' });
    setSaveState('idle');
    // 앞에서 내보낸 파일은 갤러리에 저장했거나 필요 없는 파일이다
    if (lastPath.current) {
      const old = new File('file://' + lastPath.current);
      if (old.exists) old.delete();
      lastPath.current = null;
    }
    try {
      await delay(DECODER_RELEASE_MS);
      const { project, composition, fontMgr } = input;
      const outPath = toFilePath(new File(Paths.cache, `ikit-${Date.now()}.mp4`).uri);
      await exportVideoComposition({
        videoComposition: composition,
        drawFrame: createReelDrawer(buildReelTexts(project, fontMgr)),
        onProgress: ({ framesCompleted, nbFrames }) =>
          dispatch({ type: 'progress', completed: framesCompleted, total: nbFrames }),
        ...exportOptions(),
        outPath,
      });
      lastPath.current = outPath;
      dispatch({ type: 'done', path: outPath });
    } catch (e) {
      dispatch({ type: 'fail', message: errorMessage(e) });
    }
  }, []);

  const retry = useCallback(() => {
    if (lastInput.current) run(lastInput.current);
  }, [run]);

  const save = useCallback(async () => {
    const path = lastPath.current;
    if (!path) return;
    const finish = (next: SaveState) => {
      if (lastPath.current === path) setSaveState(next);
    };
    setSaveState('saving');
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) return finish('denied');
      await MediaAsset.create('file://' + path);
      finish('saved');
    } catch {
      finish('failed');
    }
  }, []);

  const share = useCallback(async () => {
    if (lastPath.current) await shareAsync('file://' + lastPath.current, { mimeType: 'video/mp4' });
  }, []);

  return { state, saveState, run, retry, save, share };
}
