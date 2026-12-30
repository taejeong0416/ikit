import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';

import { importMedia } from '../editor/importMedia';
import { addCaption, createProject, editCaption, freeName, newId, type Project } from '../editor/project';
import { deleteReel, saveReel, type ReelSummary } from '../editor/store';
import { COVERS } from './covers';
import { dealOf } from './example';

const VIDEO: number = require('../../assets/example/knit-video.mp4');
const VIDEO_MS = 10000;

// 한 번 만들면 남는다. 예시 릴스를 지운 뒤 다시 만들지 않는다
const marker = () => new File(Paths.document, 'example-made.txt');
// 협찬이 없는 예시 릴스인지. 협찬이 있는 예시 릴스는 협찬으로 알아본다
export const isExampleReel = (id: string) => marker().exists && marker().textSync() === id;

async function photo(module: number): Promise<ImagePickerAsset> {
  const asset = Asset.fromModule(module);
  // 안드로이드에서는 앱에 든 사진의 이름만 들어 있어 파일로 꺼낸다
  asset.downloaded = false;
  await asset.downloadAsync();
  return { uri: asset.localUri!, type: 'image', mimeType: 'image/jpeg', width: asset.width ?? 540, height: asset.height ?? 960 };
}

// 릴스 폴더로 옮겨 가므로 사본을 넘긴다
async function video(): Promise<ImagePickerAsset> {
  const { localUri } = await Asset.fromModule(VIDEO).downloadAsync();
  const copy = new File(Paths.cache, `${newId('e')}.mp4`);
  await new File(localUri!).copy(copy);
  return { uri: copy.uri, type: 'video', duration: VIDEO_MS, width: 720, height: 1280 };
}

// 시각(초), 자막, 강조할 단어의 차례
type Line = [time: number, text: string, marks: number[]];
const withLines = (project: Project, lines: Line[]) =>
  lines.reduce((old, [time, text, marks]) => {
    const { project: next, id } = addCaption(old, time, text);
    return id ? editCaption(next, id, { marks }) : next;
  }, project);

async function make(assets: ImagePickerAsset[], from: { dealId: string } | { name: string }, lines: Line[]) {
  const id = newId('r');
  const media = await importMedia(id, assets, () => {});
  if (media.length < assets.length) {
    deleteReel(id);
    throw new Error('예시 파일을 넣지 못했다');
  }
  const project = createProject(id, media, 'dealId' in from ? dealOf(from.dealId) : null);
  saveReel(withLines('name' in from ? { ...project, name: from.name } : project, lines));
  return id;
}

// 만들기 탭에 예시 릴스를 넣는다. 넣었으면 true
export async function addExampleReels(reels: ReelSummary[]): Promise<boolean> {
  if (marker().exists) return false;
  marker().create();
  try {
    const tint = await make([await photo(COVERS.tint), await photo(COVERS.palette), await photo(COVERS.blusher)], { name: freeName('틴트 발색 비교', reels.map(({ name }) => name)) }, [
      [0.3, '요즘 매일 바르는 틴트', [3]],
      [3.3, '눈은 핑크로 맞추고', [1]],
      [6.3, '볼까지 같은 색으로', [1]],
    ]);
    marker().write(tint);
    if (!reels.some(({ dealId }) => dealId === 'dailyfit')) {
      await make([await video(), await photo(COVERS.coat), await photo(COVERS.waist)], { dealId: 'dailyfit' }, [
        [0.5, '니트에 롱스커트면 충분해요', [1]],
        [4, '옆에서 봐도 깔끔해요', [2]],
        [10.4, '나갈 땐 코트만 걸쳐요', [2]],
        [13.4, '코디 기록은 데일리핏 앱으로', [2, 3]],
      ]);
    }
    return true;
  } catch {
    // 다음에 켤 때 다시 만든다
    marker().delete();
    return false;
  }
}
