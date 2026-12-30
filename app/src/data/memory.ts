import { File, Paths } from 'expo-file-system';

import { textOr } from './deals';
import { pastOf, type Past, type Writing } from './writings';

// 크리에이터가 직접 적거나 비서의 카드에서 고른 것. AI에 글을 부탁할 때 함께 보낸다
// facts와 rules는 한 줄에 하나씩 적는다. rules는 협찬을 고르는 기준이다
export type Memory = { tone: string | null; facts: string | null; rules: string | null; refs: Ref[]; pay: Pay | null };
export type LineKey = 'facts' | 'rules';
// 따라 하고 싶은 릴스. AI는 링크를 열 수 없어 note만 읽는다
export type Ref = { note: string; link: string | null };
// 협찬비에서 세금을 떼고 받는지, 세금계산서를 쓰는지. AI에는 보내지 않는다
export type Pay = 'withheld' | 'invoice';
// 비서가 대화에서 찾아 기억할지 묻는 것
export type Keep = { kind: 'fact' | 'rule' | 'ref'; text: string; link?: string };

export const MEMORY_CHARS = 500;
export const MAX_REFS = 30;
const SENT_REFS = 10;
const NOTE_CHARS = 200;
const FILE_NAME = 'memory.json';
const NEXT_NAME = 'memory-next.json';
const memoryFile = (name: string) => new File(Paths.document, name);
const cut = (value: unknown) => textOr(value)?.slice(0, MEMORY_CHARS) ?? null;

const payOr = (value: unknown): Pay | null => (value === 'withheld' || value === 'invoice' ? value : null);
const refsOr = (value: unknown): Ref[] =>
  Array.isArray(value)
    ? value.flatMap((one: Partial<Ref> | null) => {
        const note = textOr(one?.note)?.slice(0, NOTE_CHARS);
        return note ? [{ note, link: textOr(one?.link) }] : [];
      })
    : [];
const tidy = (saved: Partial<Memory> | null): Memory => ({
  tone: cut(saved?.tone),
  facts: cut(saved?.facts),
  rules: cut(saved?.rules),
  refs: refsOr(saved?.refs).slice(0, MAX_REFS),
  pay: payOr(saved?.pay),
});

export const linesOf = (memory: Memory, key: LineKey) => memory[key]?.split('\n').flatMap((line) => textOr(line) ?? []) ?? [];

// at이 줄의 수와 같으면 새로 더하고, text가 null이면 지운다. 글자 수를 넘으면 null을 돌려준다
export function putLine(memory: Memory, key: LineKey, at: number, text: string | null): Memory | null {
  const line = textOr(text?.replace(/\s+/g, ' '));
  const lines = linesOf(memory, key).toSpliced(at, 1, ...(line ? [line] : [])).join('\n');
  return lines.length > MEMORY_CHARS ? null : { ...memory, [key]: lines || null };
}

// 한 칸에 적은 글을 링크와 메모로 나눈다. 메모가 없으면 null이다
export function readRef(text: string): Ref | null {
  const link = text.match(/https?:\/\/\S+/)?.[0] ?? null;
  const note = textOr((link ? text.replace(link, ' ') : text).replace(/\s+/g, ' '));
  return note ? { note: note.slice(0, NOTE_CHARS), link } : null;
}
export const refText = ({ note, link }: Ref) => (link ? `${note}\n${link}` : note);

// 새 레퍼런스를 앞에 둔다. 자리가 없으면 null을 돌려준다
export const addRef = (memory: Memory, ref: Ref): Memory | null =>
  memory.refs.length >= MAX_REFS ? null : { ...memory, refs: [ref, ...memory.refs] };

// 이미 적혀 있으면 그대로 두고, 자리가 없으면 null을 돌려준다
export function keepIn(memory: Memory, { kind, text, link }: Keep): Memory | null {
  if (kind === 'ref') return memory.refs.some(({ note }) => note === text) ? memory : addRef(memory, { note: text, link: link ?? null });
  const key = kind === 'fact' ? 'facts' : 'rules';
  const lines = linesOf(memory, key);
  return lines.includes(text) ? memory : putLine(memory, key, lines.length, text);
}

export function parseMemory(text: string): Memory {
  try {
    return tidy(JSON.parse(text) as Partial<Memory> | null);
  } catch {
    return tidy(null);
  }
}

export function loadMemory(): Memory {
  const file = [FILE_NAME, NEXT_NAME].map(memoryFile).find((one) => one.exists);
  return parseMemory(file ? file.textSync() : '');
}

export function saveMemory(memory: Memory) {
  // 쓰다가 꺼져도 앞 내용이 남도록 새 파일에 쓴 뒤 바꾼다
  const next = memoryFile(NEXT_NAME);
  next.create({ overwrite: true });
  next.writeSync(JSON.stringify(tidy(memory)));
  const current = memoryFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

type Sent = { tone?: string; facts?: string; rules?: string; refs?: string[]; edited?: Past[] };

// 부탁한 일에 쓰는 것만 보낸다. 보낼 것이 없으면 칸을 만들지 않는다
export function memoryInput(memory: Memory, task: 'assistant' | 'caption' | 'replies', writings: Writing[]): Sent | undefined {
  const sent: Sent = { tone: memory.tone ?? undefined, facts: memory.facts ?? undefined };
  const edited = task === 'replies' ? [] : pastOf(writings, task === 'caption' ? 'caption' : 'reply');
  if (edited.length > 0) sent.edited = edited;
  if (task === 'assistant') {
    sent.rules = memory.rules ?? undefined;
    if (memory.refs.length > 0) sent.refs = memory.refs.slice(0, SENT_REFS).map(({ note }) => note);
  }
  return Object.values(sent).some((one) => one !== undefined) ? sent : undefined;
}
