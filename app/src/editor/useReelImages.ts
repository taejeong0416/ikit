import { useEffect, useState } from 'react';
import { Asset } from 'expo-asset';
import { Skia } from 'react-native-skia';

import { ART_STICKERS } from './artStickers';
import { artKey, type ReelImages } from './drawReel';
import type { Project } from './project';
import { reelFile } from './store';

const filesOf = (project: Project) => [
  ...project.media.filter((m) => m.kind === 'image' && project.clips.some((c) => c.mediaId === m.id)).map((m) => m.file),
  ...project.overlays.flatMap(({ content }) => 
    content.kind === 'photo' ? [content.file] : content.kind === 'art' ? [artKey(content.name)] : [],
  ),
];

async function uriOf(reelId: string, file: string): Promise<string> {
  const art = ART_STICKERS.find(({ art: name }) => artKey(name) === file);
  if (!art) return reelFile(reelId, file).uri;
  const asset = await Asset.fromModule(art.asset).downloadAsync();
  return asset.localUri ?? asset.uri;
}

// 사진 클립과 얹은 사진, 그림 스티커. 아직 읽지 않은 사진이 있으면 ready가 false다
export function useReelImages(project: Project): { images: ReelImages; ready: boolean } {
  const [images, setImages] = useState<ReelImages>({});
  const missing = [...new Set(filesOf(project))].filter((file) => !(file in images));
  const key = missing.join('|');
  useEffect(() => {
    if (key === '') return;
    let cancelled = false;
    Promise.all(
      key.split('|').map(async (file) => {
        // 읽지 못한 사진은 빼고 그린다
        const data = await uriOf(project.id, file)
          .then((uri) => Skia.Data.fromURI(uri))
          .catch(() => null);
        return [file, data && Skia.Image.MakeFromEncoded(data)] as const;
      }),
    ).then((loaded) => {
      if (!cancelled) setImages((before) => ({ ...before, ...Object.fromEntries(loaded) }));
    });
    return () => {
      cancelled = true;
    };
  }, [key, project.id]);
  return { images, ready: key === '' };
}
