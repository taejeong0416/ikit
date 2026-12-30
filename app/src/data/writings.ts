import { File, Paths } from 'expo-file-system';

// AI가 쓴 글(ai)을 크리에이터가 고쳐서 보낸 글(mine). 다음 글을 쓸 때 고친 버릇을 따르게 한다
export type Writing = {
  kind: 'reply' | 'caption';
  // 협찬이나 릴스의 id. 같은 것에 다시 보내면 바꾼다
  of: string;
  // 브랜드나 릴스의 이름
  to: string;
  ai: string;
  mine: string;
  at: number;
};
export type Past = Pick<Writing, 'ai' | 'mine'>;

export const MAX_WRITINGS = 20;
const SENT = 3;
const SENT_CHARS = 500;
const FILE_NAME = 'writings.json';
const NEXT_NAME = 'writings-next.json';
const writingFile = (name: string) => new File(Paths.document, name);

const squash = (text: string) => text.replace(/\s/g, '');

// 새 글을 앞에 둔다. 고치지 않은 글은 AI의 말이라 쌓지 않는다
export function addWriting(list: Writing[], one: Writing): Writing[] {
  if (squash(one.ai) === squash(one.mine) || squash(one.mine) === '') return list;
  const same = list.filter(({ kind, of }) => kind === one.kind && of !== one.of);
  return [one, ...same.slice(0, MAX_WRITINGS - 1), ...list.filter(({ kind }) => kind !== one.kind)];
}

// AI에 함께 보낼 최근 글
export const pastOf = (list: Writing[], kind: Writing['kind']): Past[] =>
  list
    .filter((one) => one.kind === kind)
    .slice(0, SENT)
    .map(({ ai, mine }) => ({ ai: ai.slice(0, SENT_CHARS), mine: mine.slice(0, SENT_CHARS) }));

export function parseWritings(text: string): Writing[] {
  try {
    return (JSON.parse(text) as Writing[]).filter(
      (one) =>
        (one?.kind === 'reply' || one?.kind === 'caption') &&
        [one.of, one.to, one.ai, one.mine].every((value) => typeof value === 'string') &&
        typeof one.at === 'number',
    );
  } catch {
    return [];
  }
}

export function loadWritings(): Writing[] {
  const file = [FILE_NAME, NEXT_NAME].map(writingFile).find((one) => one.exists);
  return file ? parseWritings(file.textSync()) : [];
}

export function saveWritings(list: Writing[]) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = writingFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(list));
  const current = writingFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

export const keepWriting = (one: Omit<Writing, 'at'>) => saveWritings(addWriting(loadWritings(), { ...one, at: Date.now() }));
