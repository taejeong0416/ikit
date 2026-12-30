import { Directory, File, Paths } from 'expo-file-system';

// 앱이 폰에 저장하는 것 전부. 새 파일을 저장하기 시작하면 여기에 더한다
const FOLDERS = ['reels', 'models'];
const FILES = ['deals', 'plans', 'memory', 'writings', 'channel'].flatMap((name) => [`${name}.json`, `${name}-next.json`]);
const MARKERS = ['example.txt', 'example-made.txt', 'notices.txt'];

function bytesOf(...path: string[]) {
  const folder = new Directory(Paths.document, ...path);
  return folder.exists ? (folder.size ?? 0) : 0;
}

export const usedBytes = () => ({ works: bytesOf('reels'), model: bytesOf('models') });

// 릴스나 촬영 하나가 차지한 크기
export const workBytes = (id: string) => bytesOf('reels', id);

export function sizeText(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)}GB`;
  if (bytes >= 1e6 || bytes === 0) return `${Math.round(bytes / 1e6)}MB`;
  return `${Math.ceil(bytes / 1e3)}KB`;
}

export function eraseModel() {
  const folder = new Directory(Paths.document, 'models');
  if (folder.exists) folder.delete();
}

export function eraseAll() {
  for (const one of [
    ...FOLDERS.map((name) => new Directory(Paths.document, name)),
    ...[...FILES, ...MARKERS].map((name) => new File(Paths.document, name)),
  ]) {
    if (one.exists) one.delete();
  }
}
