import { useCallback, useEffect, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import { Skia, type SkTypefaceFontProvider } from 'react-native-skia';

import { toFilePath } from '../video/composition';
import { CAPTION_FONT_FAMILY } from './drawReel';
import { sampleClips } from './sampleClips';

export type ReloadFail = 'asset' | 'player';

type Paths = Record<string, string>;
type State = { key: string } & (
  | { status: 'loading' }
  | { status: 'failed'; message: string }
  | { status: 'ready'; paths: Paths; fontMgr: SkTypefaceFontProvider }
);

const FONT_MODULE: number = require('../../assets/fonts/Pretendard-SemiBold.otf');

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function downloadAsset(module: number, name: string) {
  const asset = Asset.fromModule(module);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error(`${name} 경로를 얻지 못함`);
  return toFilePath(asset.localUri);
}

async function loadClips(files: string[]): Promise<Paths> {
  const paths: Paths = {};
  await Promise.all(
    files.map(async (file) => {
      const path = await downloadAsset(sampleClips[file].video, file);
      const info = new File('file://' + path);
      // 파일이 없거나 비어 있으면 플레이어가 앱을 끌 수 있어 미리 막는다
      if (!info.exists || !info.size) throw new Error(`클립 파일이 비어 있음: ${file}`);
      paths[file] = path;
    }),
  );
  return paths;
}

async function loadFont(): Promise<SkTypefaceFontProvider> {
  const path = await downloadAsset(FONT_MODULE, '글꼴');
  const data = await Skia.Data.fromURI('file://' + path);
  const typeface = Skia.Typeface.MakeFromData(data);
  if (!typeface) throw new Error('글꼴을 읽지 못함');
  const fontMgr = Skia.TypefaceFontProvider.Make();
  fontMgr.registerFont(typeface, CAPTION_FONT_FAMILY);
  return fontMgr;
}

export function useReelAssets(projectId: string, files: string[]) {
  const [loadCount, setLoadCount] = useState(0);
  const [state, setState] = useState<State>({ key: '', status: 'loading' });
  const failRef = useRef<ReloadFail | null>(null);
  const loadKey = `${projectId}:${loadCount}`;
  const keyRef = useRef(loadKey);

  useEffect(() => {
    keyRef.current = loadKey;
    let cancelled = false;
    const forceFail = failRef.current === 'asset';
    failRef.current = null;
    (async () => {
      try {
        const [paths, fontMgr] = await Promise.all([loadClips(files), loadFont()]);
        if (forceFail) throw new Error('일부러 낸 오류');
        if (!cancelled) setState({ key: loadKey, status: 'ready', paths, fontMgr });
      } catch (e) {
        if (!cancelled) setState({ key: loadKey, status: 'failed', message: errorMessage(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadKey, files]);

  const reload = useCallback((options?: { fail?: ReloadFail }) => {
    failRef.current = options?.fail ?? null;
    setLoadCount((count) => count + 1);
  }, []);

  const fail = useCallback((message: string) => {
    setState((current) =>
      current.key === keyRef.current ? { key: current.key, status: 'failed', message } : current,
    );
  }, []);

  // 다른 프로젝트나 이전 읽기의 결과는 읽는 중으로 본다
  const current: State = state.key === loadKey ? state : { key: loadKey, status: 'loading' };
  return {
    loadKey,
    status: current.status,
    message: current.status === 'failed' ? current.message : null,
    paths: current.status === 'ready' ? current.paths : null,
    fontMgr: current.status === 'ready' ? current.fontMgr : null,
    reload,
    fail,
  };
}
