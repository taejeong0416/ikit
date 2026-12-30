import { Directory, File, Paths } from 'expo-file-system';

// 앱이 폰에 저장하는 것 전부. 새 파일을 저장하기 시작하면 여기에 더한다
const FOLDERS = ['reels', 'models'];
const FILES = ['deals', 'plans', 'sources', 'wiki', 'channel'].flatMap((name) => [`${name}.json`, `${name}-next.json`]);
const MARKERS = ['example.txt', 'example-made.txt', 'notices.txt', 'pay.txt'];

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

// 없거나 읽을 수 없으면 null이다
export function readJson(name: string): unknown {
  const file = [`${name}.json`, `${name}-next.json`].map((one) => new File(Paths.document, one)).find((one) => one.exists);
  try {
    return file ? JSON.parse(file.textSync()) : null;
  } catch {
    return null;
  }
}

export function writeJson(name: string, value: unknown) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = new File(Paths.document, `${name}-next.json`);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(value));
  const current = new File(Paths.document, `${name}.json`);
  if (current.exists) current.delete();
  next.moveSync(current);
}

// 협찬비에서 세금을 떼고 받는지, 세금계산서를 쓰는지. AI에는 보내지 않는다
export type Pay = 'withheld' | 'invoice';
const payFile = () => new File(Paths.document, 'pay.txt');
export function loadPay(): Pay | null {
  const text = payFile().exists ? payFile().textSync() : '';
  return text === 'withheld' || text === 'invoice' ? text : null;
}
export function savePay(pay: Pay | null) {
  if (payFile().exists) payFile().delete();
  if (pay) payFile().write(pay);
}
