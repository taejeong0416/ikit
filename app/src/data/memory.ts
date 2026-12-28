import { File, Paths } from 'expo-file-system';

import { textOr } from './deals';

// 크리에이터가 직접 적어 둔 것. AI가 답장, 대본, 캡션을 쓸 때 함께 보낸다
// facts는 한 줄에 하나씩 적은 사실이다
export type Memory = { tone: string | null; facts: string | null; pay: Pay | null };
// 협찬비에서 세금을 떼고 받는지, 세금계산서를 쓰는지. AI에는 보내지 않는다
export type Pay = 'withheld' | 'invoice';

export const MEMORY_CHARS = 500;
const FILE_NAME = 'memory.json';
const NEXT_NAME = 'memory-next.json';
const memoryFile = (name: string) => new File(Paths.document, name);
const cut = (value: unknown) => textOr(value)?.slice(0, MEMORY_CHARS) ?? null;

const payOr = (value: unknown): Pay | null => (value === 'withheld' || value === 'invoice' ? value : null);

export const factsOf = ({ facts }: Memory) => facts?.split('\n').flatMap((line) => textOr(line) ?? []) ?? [];

// at이 사실의 수와 같으면 새로 더하고, text가 null이면 지운다. 글자 수를 넘으면 null을 돌려준다
export function putFact(memory: Memory, at: number, text: string | null): Memory | null {
  const line = textOr(text?.replace(/\s+/g, ' '));
  const facts = factsOf(memory).toSpliced(at, 1, ...(line ? [line] : [])).join('\n');
  return facts.length > MEMORY_CHARS ? null : { ...memory, facts: facts || null };
}

export function parseMemory(text: string): Memory {
  try {
    const saved = JSON.parse(text) as Partial<Memory> | null;
    return { tone: cut(saved?.tone), facts: cut(saved?.facts), pay: payOr(saved?.pay) };
  } catch {
    return { tone: null, facts: null, pay: null };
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
  next.writeSync(JSON.stringify({ tone: cut(memory.tone), facts: cut(memory.facts), pay: memory.pay }));
  const current = memoryFile(FILE_NAME);
  if (current.exists) current.delete();
  next.moveSync(current);
}

// AI에 보낼 칸. 적은 것이 없으면 보내지 않는다
export function memoryInput({ tone, facts }: Pick<Memory, 'tone' | 'facts'>) {
  return tone || facts ? { tone: tone ?? undefined, facts: facts ?? undefined } : undefined;
}
