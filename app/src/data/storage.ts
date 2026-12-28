import { Directory, File, Paths } from 'expo-file-system';

// 앱이 폰에 저장하는 것 전부. 새 파일을 저장하기 시작하면 여기에 더한다
const FOLDERS = ['reels', 'models'];
const FILES = ['deals', 'plans', 'memory'].flatMap((name) => [`${name}.json`, `${name}-next.json`]);
const MARKERS = ['example.txt', 'example-made.txt'];

function bytesOf(name: string) {
  const folder = new Directory(Paths.document, name);
  return folder.exists ? (folder.size ?? 0) : 0;
}

export const usedBytes = () => ({ works: bytesOf('reels'), model: bytesOf('models') });

export function sizeText(bytes: number) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)}GB`;
  return bytes === 0 ? '0MB' : `${Math.max(1, Math.round(bytes / 1e6))}MB`;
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
