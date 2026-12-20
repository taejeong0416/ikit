import { Asset } from 'expo-asset';
import { getDocumentAsync } from 'expo-document-picker';
import { File } from 'expo-file-system';

import MediaTools from '../../modules/media-tools';
import { toFilePath } from '../video/composition';
import type { Effect } from './effects';
import { pickAssets } from './importMedia';
import { newId } from './project';
import { WAVE_RATE, type Source } from './sounds';
import { reelFile } from './store';

// 파일을 릴스 폴더로 옮기고 길이와 파형을 읽는다. 소리가 없으면 파일을 지우고 실패한다
async function importSound(reelId: string, source: File, name: string, keep = false): Promise<Source> {
  const file = `${newId('s')}${source.extension || '.m4a'}`;
  const target = reelFile(reelId, file);
  if (keep) await source.copy(target);
  else await source.move(target);
  try {
    const { duration, peaks } = await MediaTools.readWave(toFilePath(target.uri), WAVE_RATE);
    return { name, file, length: duration, wave: peaks };
  } catch (e) {
    target.delete();
    throw e;
  }
}

const baseName = (name: string) => name.replace(/\.[^.]+$/, '');

// 고르지 않으면 null이다. onPicked는 고른 뒤 읽기 시작할 때 부른다
export async function pickMusic(reelId: string, from: 'file' | 'video', onPicked: () => void): Promise<Source | null> {
  if (from === 'video') {
    const [asset] = await pickAssets(['videos'], 1);
    if (!asset) return null;
    onPicked();
    return importSound(reelId, new File(asset.uri), '영상에서 가져온 소리');
  }
  const { assets } = await getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (!assets) return null;
  onPicked();
  return importSound(reelId, new File(assets[0].uri), baseName(assets[0].name));
}

export async function importEffect(reelId: string, { label, asset }: Effect): Promise<Source> {
  const { localUri } = await Asset.fromModule(asset).downloadAsync();
  return importSound(reelId, new File(localUri!), label, true);
}

export const importRecording = (reelId: string, uri: string) => importSound(reelId, new File(uri), '녹음');
