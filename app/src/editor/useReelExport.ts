import { useCallback, useReducer, useRef, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import { Asset as MediaAsset, requestPermissionsAsync } from 'expo-media-library';
import { exportVideoComposition } from '@azzapp/react-native-skia-video';
import type { SkTypefaceFontProvider } from 'react-native-skia';

import {
  buildComposition,
  exportOptions,
  exportReducer,
  toFilePath,
  type ExportState,
} from '../video/composition';
import { buildReelTexts, createReelDrawer } from './drawReel';
import { clipFile, saveMessage, type Project, type SaveResult } from './project';

type ExportInput = {
  project: Project;
  paths: Record<string, string>;
  fontMgr: SkTypefaceFontProvider;
};

// 미리보기 디코더가 풀릴 때까지 기다리는 시간
const DECODER_RELEASE_MS = 150;

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));
const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function useReelExport() {
  const [state, dispatch] = useReducer(exportReducer, { status: 'idle' } as ExportState);
  const [saveText, setSaveText] = useState<string | null>(null);
  const [canSave, setCanSave] = useState(true);
  // 저장 결과를 보일 파일. 새로 내보내면 앞 저장의 결과를 버린다
  const savingPath = useRef<string | null>(null);
  const failNext = useRef(false);
  const lastInput = useRef<ExportInput | null>(null);

  const run = useCallback(async (input: ExportInput) => {
    lastInput.current = input;
    dispatch({ type: 'start' });
    setSaveText(null);
    setCanSave(true);
    savingPath.current = null;
    const startedAt = Date.now();
    try {
      await delay(DECODER_RELEASE_MS);
      if (failNext.current) {
        failNext.current = false;
        throw new Error('일부러 낸 오류');
      }
      const { project, paths, fontMgr } = input;
      const videoComposition = buildComposition(
        project.clips.map((clip) => ({
          id: clip.id,
          path: paths[clipFile(clip)],
          duration: clip.duration,
        })),
      );
      const drawFrame = createReelDrawer(buildReelTexts(project, fontMgr));
      const outPath = toFilePath(new File(Paths.cache, `ikit-export-${Date.now()}.mp4`).uri);
      await exportVideoComposition({
        videoComposition,
        drawFrame,
        onProgress: ({ framesCompleted, nbFrames }) =>
          dispatch({ type: 'progress', completed: framesCompleted, total: nbFrames }),
        ...exportOptions(),
        outPath,
      });
      const bytes = new File('file://' + outPath).size;
      dispatch({ type: 'done', elapsedMs: Date.now() - startedAt, bytes, path: outPath });
    } catch (e) {
      dispatch({ type: 'fail', message: errorMessage(e) });
    }
  }, []);

  const retry = useCallback(() => {
    if (lastInput.current) run(lastInput.current);
  }, [run]);

  const save = useCallback(async () => {
    if (state.status !== 'done' || savingPath.current === state.path) return;
    const { path } = state;
    savingPath.current = path;
    setCanSave(false);
    const finish = (result: SaveResult) => {
      if (savingPath.current !== path) return;
      setSaveText(saveMessage(result));
      if (result.ok) return;
      savingPath.current = null;
      setCanSave(true);
    };
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        finish({ ok: false, reason: '권한 거부' });
        return;
      }
      await MediaAsset.create('file://' + path);
      finish({ ok: true });
    } catch (e) {
      finish({ ok: false, reason: errorMessage(e) });
    }
  }, [state]);

  const armFail = useCallback(() => {
    failNext.current = true;
  }, []);

  return { state, saveText, canSave, run, retry, save, armFail };
}
