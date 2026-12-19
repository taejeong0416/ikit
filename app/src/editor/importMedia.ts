import { File } from 'expo-file-system';
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker';
import { getThumbnailAsync } from 'expo-video-thumbnails';

import { MIN_CLIP_SECONDS, newId, type Media } from './project';
import { reelDir, reelFile } from './store';

const MAX_VIDEOS = 10;
const MAX_THUMBS = 12;

export async function pickVideos(): Promise<ImagePickerAsset[]> {
  const result = await launchImageLibraryAsync({
    mediaTypes: ['videos'],
    allowsMultipleSelection: true,
    orderedSelection: true,
    selectionLimit: MAX_VIDEOS,
  });
  return result.canceled ? [] : result.assets;
}

async function importOne(reelId: string, asset: ImagePickerAsset): Promise<Media | null> {
  const id = newId('m');
  const duration = (asset.duration ?? 0) / 1000;
  const source = new File(asset.uri);
  const names: string[] = [];
  try {
    if (duration < MIN_CLIP_SECONDS) return null;
    const thumbEvery = Math.max(1, duration / MAX_THUMBS);
    for (let time = 0; time < duration - 0.1; time += thumbEvery) {
      const { uri } = await getThumbnailAsync(asset.uri, { time: Math.round(time * 1000), quality: 0.6 });
      const name = `${id}-${names.length}.jpg`;
      await new File(uri).move(reelFile(reelId, name));
      names.push(name);
    }
    const file = `${id}${source.extension || '.mp4'}`;
    await source.move(reelFile(reelId, file));
    return { id, file, duration, thumbs: names, thumbEvery };
  } catch {
    // 장면을 뽑지 못하는 영상은 플레이어에서도 열리지 않으므로 뺀다
    for (const name of names) reelFile(reelId, name).delete();
    if (source.exists) source.delete();
    return null;
  }
}

export async function importVideos(
  reelId: string,
  assets: ImagePickerAsset[],
  onProgress: (current: number) => void,
): Promise<Media[]> {
  reelDir(reelId).create({ intermediates: true, idempotent: true });
  const media: Media[] = [];
  for (const [i, asset] of assets.entries()) {
    onProgress(i + 1);
    const imported = await importOne(reelId, asset);
    if (imported) media.push(imported);
  }
  return media;
}
