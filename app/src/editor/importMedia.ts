import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync, type ImagePickerAsset } from 'expo-image-picker';
import { getThumbnailAsync } from 'expo-video-thumbnails';

import MediaTools from '../../modules/media-tools';
import { toFilePath } from '../video/composition';
import { FRAME_SECONDS, MIN_CLIP_SECONDS, newId, type Media } from './project';
import { reelDir, reelFile } from './store';

const MAX_MEDIA = 10;
const MAX_THUMBS = 12;
const MAX_IMAGE_SIDE = 1920;
// 사진 클립을 늘릴 수 있는 길이
const IMAGE_DURATION = 3600;

type Kinds = NonNullable<Parameters<typeof launchImageLibraryAsync>[0]>['mediaTypes'];

export async function pickAssets(kinds: Kinds, limit = MAX_MEDIA): Promise<ImagePickerAsset[]> {
  const result = await launchImageLibraryAsync({
    mediaTypes: kinds,
    allowsMultipleSelection: limit > 1,
    orderedSelection: true,
    selectionLimit: limit,
  });
  return result.canceled ? [] : result.assets;
}

const imageMedia = (id: string, file: string): Media => ({
  id,
  kind: 'image',
  file,
  duration: IMAGE_DURATION,
  thumbs: [file],
  thumbEvery: IMAGE_DURATION,
});

// 찍은 방향대로 돌리고 크기를 줄여 릴스 폴더에 넣는다
async function importPhoto(reelId: string, asset: ImagePickerAsset): Promise<{ file: string; aspect: number }> {
  const transparent = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp';
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > MAX_IMAGE_SIDE) {
    context.resize(asset.width > asset.height ? { width: MAX_IMAGE_SIDE } : { height: MAX_IMAGE_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync(
    transparent ? { format: SaveFormat.PNG } : { format: SaveFormat.JPEG, compress: 0.9 },
  );
  const file = `${newId('p')}.${transparent ? 'png' : 'jpg'}`;
  await new File(saved.uri).move(reelFile(reelId, file));
  return { file, aspect: saved.width / saved.height };
}

async function importVideo(reelId: string, asset: ImagePickerAsset): Promise<Media | null> {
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
    return { id, kind: 'video', file, duration, thumbs: names, thumbEvery };
  } catch {
    // 장면을 뽑지 못하는 영상은 플레이어에서도 열리지 않으므로 뺀다
    for (const name of names) reelFile(reelId, name).delete();
    if (source.exists) source.delete();
    return null;
  }
}

async function importOne(reelId: string, asset: ImagePickerAsset): Promise<Media | null> {
  if (asset.type !== 'image') return importVideo(reelId, asset);
  try {
    return imageMedia(newId('m'), (await importPhoto(reelId, asset)).file);
  } catch {
    return null;
  }
}

export async function importMedia(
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

// 얹을 사진 한 장. 고르지 않으면 null이다
export async function pickPhoto(reelId: string): Promise<{ file: string; aspect: number } | null> {
  const [asset] = await pickAssets(['images'], 1);
  return asset ? importPhoto(reelId, asset) : null;
}

// 영상의 한 장면을 사진으로 만든다
export async function freezeFrame(reelId: string, media: Media, time: number): Promise<Media> {
  if (media.kind === 'image') return media;
  const id = newId('m');
  const file = `${id}.jpg`;
  const at = Math.min(time, media.duration - 2 * FRAME_SECONDS);
  const pathOf = (name: string) => toFilePath(reelFile(reelId, name).uri);
  await MediaTools.saveFrame(pathOf(media.file), at, pathOf(file));
  return imageMedia(id, file);
}
